import { eq } from 'drizzle-orm'
import type { Branch, BranchList } from '../preload/index.d'
import { db } from './db'
import { projects } from './db/schema'
import { runGit } from './git'

const FETCH_TIMEOUT_MS = 120_000
// Long, as stopping git halfway would leave a mix of both branches.
const SWITCH_TIMEOUT_MS = 600_000

function projectDirectory(projectId: number): string {
  const project = db.select().from(projects).where(eq(projects.id, projectId)).get()
  if (!project) throw new Error('This project no longer exists.')
  return project.projectDirectory
}

function lines(output: string): string[] {
  return output.split('\n').filter(Boolean)
}

async function readBranches(directory: string): Promise<Branch[]> {
  const [refs, remoteNames] = await Promise.all([
    runGit(directory, [
      'for-each-ref',
      '--sort=-committerdate',
      // Aliases such as origin/HEAD have a symref.
      '--format=%(if)%(symref)%(then)%(else)%(refname)%(end)',
      'refs/heads',
      'refs/remotes'
    ]).then(lines),
    runGit(directory, ['remote']).then(lines)
  ])

  const local: Branch[] = []
  const onRemotes: Branch[] = []
  for (const ref of refs) {
    if (ref.startsWith('refs/heads/')) {
      local.push({ name: ref.slice('refs/heads/'.length), remote: null })
      continue
    }
    const path = ref.slice('refs/remotes/'.length)
    // Both remote and branch names can contain slashes.
    const remote = remoteNames.find((name) => path.startsWith(`${name}/`))
    if (remote) onRemotes.push({ name: path.slice(remote.length + 1), remote })
  }

  const localNames = new Set(local.map(({ name }) => name))
  return (
    [...local, ...onRemotes.filter(({ name }) => !localNames.has(name))]
      // Git would read such a name as an option.
      .filter(({ name }) => !name.startsWith('-'))
  )
}

export async function listBranches(projectId: number): Promise<BranchList | null> {
  const directory = projectDirectory(projectId)
  const isRepository = await runGit(directory, ['rev-parse', '--is-inside-work-tree']).then(
    (output) => output.trim() === 'true',
    () => false
  )
  if (!isRepository) return null

  const [current, branches] = await Promise.all([
    runGit(directory, ['branch', '--show-current']),
    readBranches(directory)
  ])
  return { current: current.trim() || null, branches }
}

export async function fetchBranches(projectId: number): Promise<void> {
  await runGit(projectDirectory(projectId), ['fetch', '--all', '--quiet'], FETCH_TIMEOUT_MS)
}

// Git refuses when this would overwrite uncommitted changes.
export async function switchBranch(projectId: number, { name, remote }: Branch): Promise<void> {
  const directory = projectDirectory(projectId)
  const branches = await readBranches(directory)
  if (!branches.some((branch) => branch.name === name && branch.remote === remote)) {
    throw new Error(`The branch ${name} no longer exists.`)
  }
  await runGit(
    directory,
    remote === null
      ? ['switch', '--quiet', '--no-guess', name]
      : ['switch', '--quiet', '--create', name, '--track', `refs/remotes/${remote}/${name}`],
    SWITCH_TIMEOUT_MS
  )
}

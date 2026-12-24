import { execFile } from 'child_process'
import type { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod'
import { keepStart } from './paths'

const MAX_OUTPUT = 40_000

// A branch, tag, commit or range. Can't be an option (-x) or reach a file (rev:path).
const ref = z.string().regex(/^[^\s\-:][^\s:]*$/, 'Not a valid branch, tag, commit or range')
// Stays in the project folder, and can't use git's :(...) path syntax.
const path = z
  .string()
  .min(1)
  .refine(
    (value) => !/^([:/\\]|[a-z]:)/i.test(value) && !value.split(/[/\\]/).includes('..'),
    'Use a path inside the project'
  )

const inputSchema = z.object({
  command: z.enum(['status', 'branches', 'tags', 'remotes', 'log', 'show', 'diff', 'blame']),
  ref: ref.optional().describe('For log, show, diff and blame. Ranges such as main..dev work too'),
  path: path.optional().describe('Only this file or folder. Required for blame'),
  limit: z.number().int().min(1).max(200).default(30).describe('Most commits for log'),
  stat: z.boolean().default(false).describe('For show and diff: only list the changed files')
})
type GitInput = z.infer<typeof inputSchema>

// Only commands that read. Diffs never run the programs a repository can configure for them.
function toArguments({ command, ref, path, limit, stat }: GitInput): string[] {
  const refs = ref ? [ref] : []
  const paths = ['--', ...(path ? [path] : [])]
  const diffOptions = ['--no-ext-diff', '--no-textconv', ...(stat ? ['--stat'] : [])]

  switch (command) {
    case 'status':
      return ['status', '--short', '--branch', ...paths]
    case 'branches':
      return ['branch', '--all', '-vv', '--sort=-committerdate']
    case 'tags':
      return ['tag', '--list', '--sort=-creatordate']
    case 'remotes':
      return ['remote', '-v']
    case 'log':
      return [
        'log',
        `--max-count=${limit}`,
        '--date=short',
        '--format=%h %ad %an%d %s',
        ...refs,
        ...paths
      ]
    case 'show':
      return ['show', ...diffOptions, ...refs, ...paths]
    case 'diff':
      return ['diff', ...diffOptions, ...refs, ...paths]
    case 'blame':
      if (!path) throw new Error('blame needs a path.')
      return ['blame', '--date=short', '--no-textconv', ...refs, ...paths]
  }
}

export function runGit(directory: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      // fsmonitor is another setting that can run a program.
      ['--no-pager', '--no-optional-locks', '-c', 'core.fsmonitor=false', ...args],
      {
        cwd: directory,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        windowsHide: true,
        timeout: 30_000,
        maxBuffer: 50_000_000
      },
      (error, stdout, stderr) => {
        if (error) return reject(new Error(stderr.trim() || error.message))
        // Remote addresses can contain a password or token.
        resolve(stdout.replace(/(\w+:\/\/)[^/\s@]+@/g, '$1'))
      }
    )
  })
}

export function registerGitTool(server: McpServer, directory: string): void {
  server.registerTool(
    'git',
    {
      description:
        "Read the project's git repository: status, branches, tags, remotes, log, show, diff or blame. It can't change anything or contact a remote, so remote branches are as of the last fetch.",
      inputSchema
    },
    async (input) => {
      // Outside a repository, git diff would compare any two files instead of failing.
      await runGit(directory, ['rev-parse', '--is-inside-work-tree'])
      const output = await runGit(directory, toArguments(input))
      return {
        content: [{ type: 'text', text: keepStart(output, MAX_OUTPUT) || '(no output)' }]
      }
    }
  )
}

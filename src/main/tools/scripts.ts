import { execFileSync, spawn, type ChildProcess } from 'child_process'
import { existsSync, readFileSync, realpathSync } from 'fs'
import { dirname, join } from 'path'
import type { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod'
import type { RequireApproval } from '.'
import { keepEnd, resolveInside } from './paths'

const MAX_OUTPUT = 20_000
const MAX_RUNNING = 5

// Scripts that run or check a project, with variants such as test:unit. Others, such as deploy
// or db:reset, could do damage.
const SAFE_SCRIPT = /^(dev|start|serve|preview|test|build|lint|typecheck|check)(:[\w.-]+)*$/
const UNSAFE_VARIANT = /deploy|publish|release|prod|reset|drop|seed|migrat|clean|fix|write|update/i

interface Command {
  cwd: string
  // Such as npm run test.
  line: string
  // Windows would otherwise start a git.cmd in the folder instead of the real git.
  ignoreProgramsInFolder?: boolean
}

interface PackageScript extends Command {
  // What the script does, from package.json.
  script: string
}

interface Script {
  child: ChildProcess
  output: string
  // null while it is running.
  result: string | null
  finished: Promise<void>
}

const running = new Set<ChildProcess>()

// Stops a script and everything it started.
function stop(child: ChildProcess): void {
  if (!running.delete(child) || child.pid === undefined) return
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore'
      })
    } else {
      process.kill(-child.pid, 'SIGKILL')
    }
  } catch {
    // It had already ended.
  }
}

export function stopAllScripts(): void {
  for (const child of [...running]) stop(child)
}

function readScripts(folder: string): Record<string, string> {
  const file = join(folder, 'package.json')
  if (!existsSync(file)) throw new Error('There is no package.json in that folder.')
  return (
    (JSON.parse(readFileSync(file, 'utf8')) as { scripts?: Record<string, string> }).scripts ?? {}
  )
}

// Picks the package manager by lockfile, looking up to the project folder.
function packageManager(root: string, folder: string): string {
  const lockfiles = {
    'pnpm-lock.yaml': 'pnpm',
    'yarn.lock': 'yarn',
    'bun.lock': 'bun',
    'bun.lockb': 'bun',
    'package-lock.json': 'npm'
  }
  for (let current = folder; ; current = dirname(current)) {
    for (const [lockfile, manager] of Object.entries(lockfiles)) {
      if (existsSync(join(current, lockfile))) return manager
    }
    if (current === root || current === dirname(current)) return 'npm'
  }
}

function scriptEnvironment(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: '1' }
  // These describe this app, and would confuse the project's own tools.
  for (const name of Object.keys(env)) {
    if (/^(ELECTRON_|NODE_ENV|npm_|INIT_CWD$)/i.test(name)) delete env[name]
  }
  return env
}

// The scripts one running Claude has started. Call stopAll once it has finished.
export class ScriptRunner {
  private readonly scripts = new Map<number, Script>()
  private nextId = 1
  private closed = false

  constructor(private readonly directory: string) {}

  // Checks that a script may be run, without running it.
  prepare(name: string, folder: string): PackageScript {
    const cwd = resolveInside(this.directory, folder)
    const scripts = readScripts(cwd)
    const allowed = Object.keys(scripts).filter(
      (script) => SAFE_SCRIPT.test(script) && !UNSAFE_VARIANT.test(script)
    )
    // Also makes the name safe to put on a command line.
    if (!allowed.includes(name)) {
      throw new Error(
        `"${name}" can't be run. Scripts you can run here: ${allowed.join(', ') || 'none'}.`
      )
    }
    const manager = packageManager(realpathSync(this.directory), cwd)
    return { cwd, line: `${manager} run ${name}`, script: scripts[name] }
  }

  start({ cwd, line, ignoreProgramsInFolder }: Command): number {
    if (this.closed) throw new Error('This chat has already finished.')
    if ([...this.scripts.values()].filter(({ result }) => result === null).length >= MAX_RUNNING) {
      throw new Error(`${MAX_RUNNING} scripts are already running. Stop one first.`)
    }

    const child = spawn(line, {
      cwd,
      env: {
        ...scriptEnvironment(),
        ...(ignoreProgramsInFolder && { NoDefaultCurrentDirectoryInExePath: '1' })
      },
      shell: true, // npm and the others are .cmd files on Windows
      detached: process.platform !== 'win32', // its own group, so stop reaches its children
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    })
    running.add(child)

    const script: Script = { child, output: '', result: null, finished: Promise.resolve() }
    const collect = (chunk: string): void => {
      script.output = keepEnd(script.output + chunk, MAX_OUTPUT)
    }
    child.stdout.setEncoding('utf8').on('data', collect)
    child.stderr.setEncoding('utf8').on('data', collect)
    script.finished = new Promise((resolve) => {
      child.on('error', (error) => {
        running.delete(child)
        script.result = `failed to start: ${error.message}`
        resolve()
      })
      child.on('close', (code) => {
        running.delete(child)
        script.result ??= code === null ? 'stopped' : `exited with code ${code}`
        resolve()
      })
    })

    const id = this.nextId++
    this.scripts.set(id, script)
    return id
  }

  // Waits for the script to end, up to a number of seconds, then describes it.
  async read(id: number, waitSeconds: number): Promise<string> {
    const script = this.get(id)
    let timer: NodeJS.Timeout | undefined
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, waitSeconds * 1000)
    })
    await Promise.race([script.finished, timeout])
    clearTimeout(timer)
    return `Script ${id}: ${script.result ?? 'still running'}\n\n${script.output || '(no output yet)'}`
  }

  async stop(id: number): Promise<string> {
    const { child, result } = this.get(id)
    if (result === null) stop(child)
    return this.read(id, 5)
  }

  stopAll(): void {
    this.closed = true
    for (const { child } of this.scripts.values()) stop(child)
  }

  private get(id: number): Script {
    const script = this.scripts.get(id)
    if (!script) throw new Error(`There is no script ${id}. Scripts stop when a reply ends.`)
    return script
  }
}

export function registerScriptTools(
  server: McpServer,
  runner: ScriptRunner,
  requireApproval: RequireApproval
): void {
  const id = z.number().int().describe('The number run_script or run_command returned')
  // Claude Code gives up on a tool call that takes much longer.
  const waitSeconds = z.number().min(0).max(45)
  const reply = (text: string): { content: { type: 'text'; text: string }[] } => ({
    content: [{ type: 'text', text }]
  })

  server.registerTool(
    'run_script',
    {
      description:
        'Run a package.json script that starts, tests, builds or checks the project. Returns its output once it ends or the wait is over; servers keep running in the background until you stop them or your reply ends.',
      inputSchema: z.object({
        name: z.string().describe('Script name, such as dev or test:unit'),
        folder: z.string().default('.').describe('Folder of the package.json, from the project'),
        waitSeconds: waitSeconds.default(10)
      })
    },
    async ({ name, folder, waitSeconds }) => {
      const command = runner.prepare(name, folder)
      await requireApproval(
        'run a script',
        `${command.line}\n\nRuns: ${command.script}\nIn: ${command.cwd}`,
        'This script can access the internet and change files.'
      )
      return reply(await runner.read(runner.start(command), waitSeconds))
    }
  )
  server.registerTool(
    'read_script',
    {
      description: 'Read the latest output of a script or command, waiting for it to end if asked.',
      inputSchema: z.object({ id, waitSeconds: waitSeconds.default(0) })
    },
    async ({ id, waitSeconds }) => reply(await runner.read(id, waitSeconds))
  )
  server.registerTool(
    'stop_script',
    { description: 'Stop a running script or command.', inputSchema: z.object({ id }) },
    async ({ id }) => reply(await runner.stop(id))
  )
}

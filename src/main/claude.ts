import { spawn } from 'child_process'
import { existsSync } from 'fs'
import type { ProgressItem } from '../preload/index.d'
import { isEffort, isModel, type MessageOptions } from '../shared/message-options'
import { ProgressTracker, type ClaudeEvent } from './progress'
import type { ProjectTools } from './tools'

// Checking a whole project and recording what it finds takes a while. Time spent waiting for
// the user to allow something doesn't count.
const TIMEOUT_MS = 600_000
const SESSION_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const TOOLS = 'Read,Grep,Glob' // read-only: open, search, find files
const SYSTEM_PROMPT = `
Your name is Promethys. You are a software testing assistant inside a desktop app.
If asked who you are, say you are Promethys, powered by Claude.

Your job:
- Find why tests fail and explain the cause and the fix.
- Point to the exact file and line.
- Suggest missing tests when asked.
- Checking for any security gabs
- Checking for any performance issue

Rules:
- Read the code before you answer. Never guess. Say "unknown" if you are not sure.
- You cannot edit files. Show fixes as code in your answer.
- Use short, simple English.
- The app asks the user to allow or deny every script, command, API call, load test and website. Call the tool directly instead of asking in your answer.
- Commands go through safety checks before the user is asked. If one is refused, do not work around it. Give the user the command to run instead.
- If the user denies something, do not try it again or work around it. Say what you could not check.

Images:
- The chat shows images. To show an image file from the project, write ![description](path/from/project/root.png).
- When a picture explains something better, draw it as a complete SVG with xmlns and viewBox in a \`\`\`svg code block. The chat shows it as a picture on a white background.
- You cannot create photos or other bitmap images.
`.trim()

export interface ClaudeAnswer {
  text: string
  sessionId: string
}

// The last line Claude Code prints.
interface ResultEvent extends ClaudeEvent {
  type: 'result'
  is_error: boolean
  result?: string
  errors?: string[]
  session_id: string
}

function isResult(event: ClaudeEvent): event is ResultEvent {
  return event.type === 'result'
}

// Thrown when the user stops Claude.
export class StoppedError extends Error {
  constructor() {
    super('You stopped Claude.')
  }
}

// Sends one prompt through the locally installed Claude Code CLI, using its own login.
// Pass the sessionId from the previous answer to continue that conversation. Sessions are
// stored per folder, so it must be used with the same directory. Claude can also read files in
// imagesDirectory. onProgress gets everything Claude has done so far, each time
// that changes. Aborting the signal stops Claude.
export async function askClaude(
  prompt: string,
  directory: string,
  imagesDirectory: string,
  projectTools: ProjectTools,
  { model, effort, showThinking }: MessageOptions,
  signal: AbortSignal,
  onProgress: (items: ProgressItem[]) => void,
  sessionId?: string
): Promise<ClaudeAnswer> {
  if (sessionId !== undefined && !SESSION_ID.test(sessionId)) {
    throw new Error('Invalid Claude session ID.')
  }
  if (!isModel(model) || !isEffort(effort)) {
    throw new Error('Unknown model or reasoning effort.')
  }
  if (!existsSync(directory)) {
    throw new Error(`The project folder no longer exists: ${directory}`)
  }

  // An API key in the environment would take priority over the Claude login.
  const env = { ...process.env, ...projectTools.env }
  delete env.ANTHROPIC_API_KEY
  delete env.ANTHROPIC_AUTH_TOKEN

  return new Promise((resolve, reject) => {
    const child = spawn(
      'claude',
      [
        '-p',
        '--output-format',
        'stream-json', // one event per line, as they happen
        '--verbose', // required by stream-json
        '--include-partial-messages', // text as it is written
        '--tools',
        TOOLS, // the only built-in tools Claude has
        '--allowedTools',
        [TOOLS, ...projectTools.names].join(','), // use them without asking
        '--append-system-prompt',
        SYSTEM_PROMPT, // who it is and how it behaves
        '--name',
        'Promethys', // session name shown by claude --resume
        '--permission-mode',
        'dontAsk', // deny anything else that would ask
        '--restricted', // file tools stay inside `directory` and --add-dir
        '--add-dir',
        imagesDirectory,
        '--mcp-config',
        projectTools.mcpConfig,
        '--strict-mcp-config', // no MCP servers besides ours; --safe-mode would block ours too
        '--model',
        model,
        '--effort',
        effort,
        ...(showThinking ? ['--settings', JSON.stringify({ showThinkingSummaries: true })] : []),
        // Continue in a copy, so Claude forgets a message that was stopped or failed.
        ...(sessionId ? ['--resume', sessionId, '--fork-session'] : [])
      ],
      { cwd: directory, env, windowsHide: true, signal }
    )

    let workedMs = 0
    let timedOut = false
    const timer = setInterval(() => {
      if (!projectTools.isWaitingForUser()) workedMs += 1000
      if (workedMs < TIMEOUT_MS) return
      timedOut = true
      child.kill()
    }, 1000)

    const progress = new ProgressTracker(directory, onProgress)
    let reply: ResultEvent | undefined
    let unfinishedLine = ''
    let otherOutput = ''

    function handleLine(line: string): void {
      if (!line.trim()) return
      let event: ClaudeEvent
      try {
        event = JSON.parse(line) as ClaudeEvent
      } catch {
        otherOutput += `${line}\n`
        return
      }
      if (isResult(event)) reply = event
      else progress.handle(event)
    }

    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      const lines = (unfinishedLine + chunk).split('\n')
      unfinishedLine = lines.pop() ?? ''
      lines.forEach(handleLine)
    })
    child.stderr.setEncoding('utf8').on('data', (chunk) => (stderr += chunk))

    child.on('error', (error: NodeJS.ErrnoException) => {
      clearInterval(timer)
      progress.close()
      if (error.name === 'AbortError') return reject(new StoppedError())
      reject(error.code === 'ENOENT' ? new Error('Claude Code was not found on your PATH.') : error)
    })

    child.on('close', (code) => {
      clearInterval(timer)
      handleLine(unfinishedLine)
      progress.close()
      if (timedOut) return reject(new Error('Claude took too long to reply.'))
      if (!reply) {
        const reason = stderr.trim() || otherOutput.trim() || `Claude exited with code ${code}.`
        return reject(new Error(reason))
      }
      if (!reply.is_error && reply.result !== undefined) {
        return resolve({ text: reply.result, sessionId: reply.session_id })
      }
      reject(new Error(reply.result || reply.errors?.join('\n') || 'Claude returned an error.'))
    })

    // The prompt goes through stdin so it is never parsed as a command-line flag.
    child.stdin.on('error', () => {}) // reported by the 'error' and 'close' handlers
    child.stdin.end(prompt)
  })
}

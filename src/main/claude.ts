import { spawn } from 'child_process'
import { existsSync } from 'fs'
import type { ProjectTools } from './tools'

// Checking a whole project and recording what it finds takes a while.
const TIMEOUT_MS = 600_000
const SESSION_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export interface ClaudeAnswer {
  text: string
  sessionId: string
}

// Sends one prompt through the locally installed Claude Code CLI, using its own login.
// Pass the sessionId from the previous answer to continue that conversation. Sessions are
// stored per folder, so it must be used with the same directory. Claude can also read files in
// imagesDirectory.
export async function askClaude(
  prompt: string,
  directory: string,
  imagesDirectory: string,
  projectTools: ProjectTools,
  sessionId?: string
): Promise<ClaudeAnswer> {
  if (sessionId !== undefined && !SESSION_ID.test(sessionId)) {
    throw new Error('Invalid Claude session ID.')
  }
  if (!existsSync(directory)) {
    throw new Error(`The project folder no longer exists: ${directory}`)
  }

  // An API key in the environment would take priority over the Claude login.
  const env = { ...process.env, ...projectTools.env }
  delete env.ANTHROPIC_API_KEY
  delete env.ANTHROPIC_AUTH_TOKEN

  return new Promise((resolve, reject) => {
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

Images:
- The chat shows images. To show an image file from the project, write ![description](path/from/project/root.png).
- When a picture explains something better, draw it as a complete SVG with xmlns and viewBox in a \`\`\`svg code block. The chat shows it as a picture on a white background.
- You cannot create photos or other bitmap images.
`.trim()

    const child = spawn(
      'claude',
      [
        '-p',
        '--output-format',
        'json',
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
        ...(sessionId ? ['--resume', sessionId] : [])
      ],
      { cwd: directory, env, windowsHide: true, timeout: TIMEOUT_MS }
    )

    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => (stdout += chunk))
    child.stderr.setEncoding('utf8').on('data', (chunk) => (stderr += chunk))

    child.on('error', (error: NodeJS.ErrnoException) => {
      reject(error.code === 'ENOENT' ? new Error('Claude Code was not found on your PATH.') : error)
    })

    child.on('close', (code, signal) => {
      if (signal) return reject(new Error('Claude took too long to reply.'))
      try {
        const reply = JSON.parse(stdout) as {
          is_error: boolean
          result?: string
          session_id: string
        }
        if (!reply.is_error && reply.result !== undefined) {
          return resolve({ text: reply.result, sessionId: reply.session_id })
        }
        reject(new Error(reply.result || 'Claude returned an error.'))
      } catch {
        reject(new Error(stderr.trim() || stdout.trim() || `Claude exited with code ${code}.`))
      }
    })

    // The prompt goes through stdin so it is never parsed as a command-line flag.
    child.stdin.on('error', () => {}) // reported by the 'error' and 'close' handlers
    child.stdin.end(prompt)
  })
}

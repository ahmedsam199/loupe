import { spawn } from 'child_process'
import { existsSync } from 'fs'
import { query, type SDKResultMessage } from '@anthropic-ai/claude-agent-sdk'
import type { ProgressItem } from '../preload/index.d'
import { isEffort, isModel, type MessageOptions } from '../shared/message-options'
import { LiveProgress } from './progress'
import { loadTerminalPath } from './terminal-path'
import type { ProjectTools } from './tools'

const SESSION_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const TOOLS = ['Read', 'Grep', 'Glob'] // read-only: open, search, find files
const SYSTEM_PROMPT = `
Your name is Loupe. You are a software testing assistant inside a desktop app.
If asked who you are, say you are Loupe, powered by Claude.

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
- The app asks the user to allow or deny each run_command call. Call it directly instead of asking in your answer.
- Your other tools run without asking the user, so never say or assume that the user approved what they did.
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

// Thrown when the user stops Claude.
export class StoppedError extends Error {
  constructor() {
    super('You stopped Claude.')
  }
}

// Sends one prompt through the locally installed Claude Code, using its own login.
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

  await loadTerminalPath()
  // An API key in the environment would take priority over the Claude login.
  const env = { ...process.env, ...projectTools.env }
  delete env.ANTHROPIC_API_KEY
  delete env.ANTHROPIC_AUTH_TOKEN

  const liveProgress = new LiveProgress(directory, onProgress)
  let reply: SDKResultMessage | undefined
  let stderr = ''
  let isMissing = false
  try {
    const conversation = query({
      prompt,
      options: {
        pathToClaudeCodeExecutable: 'claude', // the user's own, found on the PATH
        cwd: directory,
        env,
        // Started here because the SDK takes seconds to stop it. The signal does that at once.
        spawnClaudeCodeProcess: ({ command, args, cwd, env }) => {
          const child = spawn(command, args, { cwd, env, signal, windowsHide: true })
          child.stderr.setEncoding('utf8').on('data', (text: string) => (stderr += text))
          child.on('error', (error: NodeJS.ErrnoException) => {
            isMissing = error.code === 'ENOENT'
          })
          return child
        },
        includePartialMessages: true, // text as it is written
        tools: TOOLS, // the only built-in tools Claude has
        allowedTools: [...TOOLS, projectTools.allowed], // use them without asking
        permissionMode: 'dontAsk', // deny anything else that would ask
        extraArgs: { restricted: null }, // file tools stay inside `directory` and the next one
        additionalDirectories: [imagesDirectory],
        mcpServers: projectTools.servers,
        strictMcpConfig: true, // no MCP servers besides ours
        // Who it is and how it behaves.
        systemPrompt: { type: 'preset', preset: 'claude_code', append: SYSTEM_PROMPT },
        title: 'Loupe', // session name shown by claude --resume
        model,
        effort,
        ...(showThinking && { settings: { showThinkingSummaries: true } }),
        // Continue in a copy, so Claude forgets a message that was stopped or failed.
        ...(sessionId && { resume: sessionId, forkSession: true })
      }
    })
    for await (const message of conversation) {
      if (message.type === 'result') {
        reply = message // the final answer
      } else {
        liveProgress.track(message) // shown while the user waits
      }
    }
  } catch (error) {
    if (signal.aborted) throw new StoppedError()
    if (isMissing) {
      throw new Error('Claude Code was not found on your PATH.', { cause: error })
    }
    // After an error result Claude Code also fails. The result says why.
    if (!reply) throw stderr.trim() ? new Error(stderr.trim(), { cause: error }) : error
  } finally {
    liveProgress.close()
  }

  if (signal.aborted) throw new StoppedError()
  if (!reply) throw new Error(stderr.trim() || 'Claude stopped without an answer.')
  if (reply.subtype !== 'success') {
    throw new Error(reply.errors.join('\n') || 'Claude returned an error.')
  }
  if (reply.is_error) throw new Error(reply.result || 'Claude returned an error.')
  return { text: reply.result, sessionId: reply.session_id }
}

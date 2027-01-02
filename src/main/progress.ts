import { basename } from 'path'
import type {
  SDKAssistantMessage,
  SDKMessage,
  SDKPartialAssistantMessage,
  SDKUserMessage
} from '@anthropic-ai/claude-agent-sdk'
import type { ProgressItem } from '../preload/index.d'
import { pathInside } from './tools/paths'

type StreamEvent = SDKPartialAssistantMessage['event']
type AssistantContent = SDKAssistantMessage['message']['content']
type UserContent = SDKUserMessage['message']['content']

// Text arrives in many small pieces; the window doesn't need each one.
const UPDATE_MS = 80
const MAX_DETAIL = 200

// Reads what Claude passed to a tool.
interface ToolInput {
  // Empty unless it is a string or number.
  get: (key: string) => string
  // Short for files in the project. Others are images the user added.
  path: (key: string) => string
  // Empty unless it is an array.
  list: (key: string) => unknown[]
}

interface ToolDescription {
  label: string
  detail?: (input: ToolInput) => string
}

// How each tool is shown, by its name without the MCP server.
const TOOLS: Record<string, ToolDescription> = {
  Read: { label: 'Read', detail: ({ path }) => path('file_path') },
  Grep: { label: 'Search for', detail: ({ get }) => get('pattern') },
  Glob: { label: 'Find files', detail: ({ get }) => get('pattern') },
  list_tasks: { label: 'Check the task list' },
  create_task: { label: 'Create task', detail: ({ get }) => get('title') },
  resolve_task: {
    label: 'Resolve task',
    detail: ({ get }) => `#${get('id')} as ${get('status')}`
  },
  git: {
    label: 'Git',
    detail: ({ get }) => [get('command'), get('ref'), get('path')].filter(Boolean).join(' ')
  },
  run_script: { label: 'Run script', detail: ({ get }) => get('name') },
  run_command: {
    label: 'Run command',
    detail: ({ get, list }) => [get('program'), ...list('args')].join(' ')
  },
  read_script: { label: 'Read output of script', detail: ({ get }) => get('id') },
  stop_script: { label: 'Stop script', detail: ({ get }) => get('id') },
  http_request: { label: 'Request', detail: describeRequest },
  load_test: { label: 'Load test', detail: describeRequest },
  open_page: { label: 'Open page', detail: ({ get }) => get('url') },
  read_page: { label: 'Read the page' },
  take_screenshot: { label: 'Take a screenshot' },
  click: { label: 'Click', detail: ({ get }) => get('element') },
  type_text: { label: 'Type', detail: ({ get }) => `"${get('text')}" in ${get('element')}` },
  select_option: {
    label: 'Choose',
    detail: ({ get }) => `"${get('option')}" in ${get('element')}`
  }
}

function describeRequest({ get }: ToolInput): string {
  return `${get('method') || 'GET'} ${get('url')}`
}

function describeTool(
  name: string,
  input: Record<string, unknown>,
  directory: string
): { label: string; detail: string } {
  const tool = name.replace(/^mcp__.+?__/, '')
  if (!Object.hasOwn(TOOLS, tool)) return { label: tool, detail: '' }

  const get = (key: string): string => {
    const value = input[key]
    return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
  }
  const path = (key: string): string => {
    const value = get(key)
    return value && (pathInside(directory, value) ?? basename(value))
  }
  const list = (key: string): unknown[] => {
    const value = input[key]
    return Array.isArray(value) ? value : []
  }

  const { label, detail } = TOOLS[tool]
  return { label, detail: detail?.({ get, path, list }) ?? '' }
}

// Turns Claude Code's messages into what the chat shows while the user waits: the text Claude
// writes, what it thinks and the tools it uses, in order.
export class ProgressTracker {
  private items: ProgressItem[] = []
  private timer: NodeJS.Timeout | undefined
  private closed = false

  constructor(
    private readonly directory: string,
    private readonly onChange: (items: ProgressItem[]) => void
  ) {}

  handle(message: SDKMessage): void {
    switch (message.type) {
      case 'stream_event':
        return this.handleStreamEvent(message.event)
      case 'assistant':
        return this.addSteps(message.message.content)
      case 'user':
        return this.finishSteps(message.message.content)
    }
  }

  // Nothing is reported after this, so it can't show up in the next message.
  close(): void {
    this.closed = true
    clearTimeout(this.timer)
  }

  private handleStreamEvent(event: StreamEvent): void {
    // Starts a new text or thinking item, or adds the next piece to the current one.
    if (event.type === 'content_block_start') {
      const { type } = event.content_block
      if (type === 'text' || type === 'thinking') this.items.push({ kind: type, text: '' })
    } else if (event.type === 'content_block_delta') {
      const { delta } = event
      if (delta.type === 'text_delta') this.appendText(delta.text)
      else if (delta.type === 'thinking_delta') this.appendText(delta.thinking)
    }
  }

  private appendText(text: string): void {
    // Adds to the item being written. Thinking has no text unless its summary was asked for.
    const last = this.items.at(-1)
    if (!text || !last || last.kind === 'step') return
    last.text += text
    this.update()
  }

  private addSteps(content: AssistantContent): void {
    // Shows each tool Claude starts to use as a running step.
    for (const block of content) {
      if (block.type !== 'tool_use') continue
      const input = block.input as Record<string, unknown>
      const { label, detail } = describeTool(block.name, input, this.directory)
      this.items.push({
        kind: 'step',
        id: block.id,
        label,
        detail: detail.slice(0, MAX_DETAIL),
        status: 'running'
      })
      this.update()
    }
  }

  private finishSteps(content: UserContent): void {
    // Marks steps as done or failed. Tool results arrive as messages from the user.
    if (!Array.isArray(content)) return
    for (const block of content) {
      if (block.type !== 'tool_result') continue
      const step = this.items.find((item) => item.kind === 'step' && item.id === block.tool_use_id)
      if (step?.kind !== 'step') continue
      step.status = block.is_error ? 'failed' : 'done'
      this.update()
    }
  }

  private update(): void {
    if (this.closed || this.timer) return
    this.timer = setTimeout(() => {
      this.timer = undefined
      this.onChange(this.items)
    }, UPDATE_MS)
  }
}

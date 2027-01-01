import { basename } from 'path'
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import type { ProgressItem } from '../preload/index.d'
import { pathInside } from './tools/paths'

// Text arrives in many small pieces; the window doesn't need each one.
const UPDATE_MS = 80
const MAX_DETAIL = 200

function describeTool(
  name: string,
  input: Record<string, unknown>,
  directory: string
): { label: string; detail: string } {
  const get = (key: string): string => {
    const value = input[key]
    return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
  }
  // Short for files in the project. Others are images the user added.
  const path = (key: string): string => {
    const value = get(key)
    return value && (pathInside(directory, value) ?? basename(value))
  }
  const tool = name.replace(/^mcp__.+?__/, '')

  switch (tool) {
    case 'Read':
      return { label: 'Read', detail: path('file_path') }
    case 'Grep':
      return { label: 'Search for', detail: get('pattern') }
    case 'Glob':
      return { label: 'Find files', detail: get('pattern') }
    case 'list_tasks':
      return { label: 'Check the task list', detail: '' }
    case 'create_task':
      return { label: 'Create task', detail: get('title') }
    case 'resolve_task':
      return { label: 'Resolve task', detail: `#${get('id')} as ${get('status')}` }
    case 'git':
      return {
        label: 'Git',
        detail: [get('command'), get('ref'), get('path')].filter(Boolean).join(' ')
      }
    case 'run_script':
      return { label: 'Run script', detail: get('name') }
    case 'run_command': {
      const args = Array.isArray(input.args) ? input.args : []
      return { label: 'Run command', detail: [get('program'), ...args].join(' ') }
    }
    case 'read_script':
      return { label: 'Read output of script', detail: get('id') }
    case 'stop_script':
      return { label: 'Stop script', detail: get('id') }
    case 'http_request':
      return { label: 'Request', detail: `${get('method') || 'GET'} ${get('url')}` }
    case 'load_test':
      return { label: 'Load test', detail: `${get('method') || 'GET'} ${get('url')}` }
    case 'open_page':
      return { label: 'Open page', detail: get('url') }
    case 'read_page':
      return { label: 'Read the page', detail: '' }
    case 'take_screenshot':
      return { label: 'Take a screenshot', detail: '' }
    case 'click':
      return { label: 'Click', detail: get('element') }
    case 'type_text':
      return { label: 'Type', detail: `"${get('text')}" in ${get('element')}` }
    case 'select_option':
      return { label: 'Choose', detail: `"${get('option')}" in ${get('element')}` }
    default:
      return { label: tool, detail: '' }
  }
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
    if (message.type === 'stream_event') {
      const { event } = message
      if (event.type === 'content_block_start') {
        const { type } = event.content_block
        if (type === 'text' || type === 'thinking') this.items.push({ kind: type, text: '' })
      } else if (event.type === 'content_block_delta') {
        // Thinking has no text unless its summary was asked for.
        const { delta } = event
        const added =
          delta.type === 'text_delta'
            ? delta.text
            : delta.type === 'thinking_delta'
              ? delta.thinking
              : ''
        const last = this.items.at(-1)
        if (!added || !last || last.kind === 'step') return
        last.text += added
        this.update()
      }
    } else if (message.type === 'assistant') {
      for (const block of message.message.content) {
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
    } else if (message.type === 'user' && Array.isArray(message.message.content)) {
      for (const block of message.message.content) {
        if (block.type !== 'tool_result') continue
        const step = this.items.find(
          (item) => item.kind === 'step' && item.id === block.tool_use_id
        )
        if (step?.kind !== 'step') continue
        step.status = block.is_error ? 'failed' : 'done'
        this.update()
      }
    }
  }

  // Nothing is reported after this, so it can't show up in the next message.
  close(): void {
    this.closed = true
    clearTimeout(this.timer)
  }

  private update(): void {
    if (this.closed || this.timer) return
    this.timer = setTimeout(() => {
      this.timer = undefined
      this.onChange(this.items)
    }, UPDATE_MS)
  }
}

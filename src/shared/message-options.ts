// The only list of models and reasoning levels. The app's window, its main process and the
// types between them all use it. Has no imports, so it works in each of them.

// By the name Claude Code knows them by, in the order they are listed.
export const MODELS = {
  'claude-opus-5-6': 'Opus 5.6',
  'claude-sonnet-5-6': 'Sonnet 5.6',
  'claude-opus-5-5': 'Opus 5.5',
  'claude-sonnet-5-5': 'Sonnet 5.5',
  'claude-fable-5-2': 'Fable 5.2',
  'claude-haiku-5-5': 'Haiku 5.5'
}

export const EFFORTS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Extra high',
  max: 'Max'
}

export type Model = keyof typeof MODELS
export type Effort = keyof typeof EFFORTS

// How Claude should answer a message. Can differ between the messages of a chat.
export interface MessageOptions {
  model: Model
  // How much Claude thinks. Thinking can't be turned off, only shown or hidden.
  effort: Effort
  showThinking: boolean
}

export const DEFAULT_OPTIONS: MessageOptions = {
  model: 'claude-opus-5-6',
  effort: 'medium',
  showThinking: false
}

export function isModel(value: unknown): value is Model {
  return typeof value === 'string' && Object.hasOwn(MODELS, value)
}

export function isEffort(value: unknown): value is Effort {
  return typeof value === 'string' && Object.hasOwn(EFFORTS, value)
}

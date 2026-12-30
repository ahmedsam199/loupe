import { useState } from 'react'
import {
  DEFAULT_OPTIONS,
  isEffort,
  isModel,
  type MessageOptions
} from '../../../../../shared/message-options'

const STORAGE_KEY = 'message-options'

// Skips anything saved by a version of the app with other choices.
function load(): MessageOptions {
  let saved: Partial<MessageOptions> = {}
  try {
    saved = (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}) as typeof saved
  } catch {
    // Not readable, so start over.
  }
  const { model, effort, showThinking } = saved
  return {
    model: isModel(model) ? model : DEFAULT_OPTIONS.model,
    effort: isEffort(effort) ? effort : DEFAULT_OPTIONS.effort,
    showThinking: showThinking === true
  }
}

// How Claude should answer the next message, remembered between chats and launches.
export function useMessageOptions(): [MessageOptions, (change: Partial<MessageOptions>) => void] {
  const [options, setOptions] = useState(load)

  function change(changes: Partial<MessageOptions>): void {
    const next = { ...options, ...changes }
    setOptions(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  return [options, change]
}

import type { Result } from '../preload/index.d'

// Errors thrown to the page would arrive with Electron's own text around them.
export async function toResult(action: Promise<void>): Promise<Result> {
  try {
    await action
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

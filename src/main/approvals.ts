import type { WebContents } from 'electron'
import type { Approval } from '../preload/index.d'

export type ApprovalRequest = Omit<Approval, 'id'>

interface PendingApproval {
  approval: Approval
  window: WebContents
  answer: (allowed: boolean) => void
}

const pending = new Map<number, PendingApproval>()
let nextId = 1

// Shows the request in the window and waits for the answer. Aborting the signal denies it.
export function askUser(
  window: WebContents,
  request: ApprovalRequest,
  signal: AbortSignal
): Promise<boolean> {
  if (signal.aborted || window.isDestroyed()) return Promise.resolve(false)

  return new Promise((resolve) => {
    const id = nextId++
    const notify = (): void => {
      if (!window.isDestroyed()) window.send('approvals:changed')
    }
    const answer = (allowed: boolean): void => {
      if (!pending.delete(id)) return
      signal.removeEventListener('abort', deny)
      notify()
      resolve(allowed)
    }
    const deny = (): void => answer(false)

    pending.set(id, { approval: { id, ...request }, window, answer })
    signal.addEventListener('abort', deny)
    notify()
  })
}

// Oldest first.
export function listApprovals(window: WebContents): Approval[] {
  return [...pending.values()]
    .filter((item) => item.window === window)
    .map(({ approval }) => approval)
}

export function answerApproval(window: WebContents, id: number, allowed: boolean): void {
  const item = pending.get(id)
  if (item?.window === window) item.answer(allowed)
}

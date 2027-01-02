import { ipcMain } from 'electron'
import type { MessageOptions } from '../../shared/message-options'
import { askUser } from '../approvals'
import { listChats, listMessages, sendMessage } from '../chats'
import { StoppedError } from '../claude'

// The message each window is waiting on, by the id of its web contents.
const sending = new Map<number, AbortController>()

// In any window.
export function isClaudeWorking(): boolean {
  return sending.size > 0
}

export function registerChatsIPC(): void {
  ipcMain.handle('chats:list', (_, projectId: number | null) => listChats(projectId))
  ipcMain.handle('chats:messages', (_, chatId: number) => listMessages(chatId))
  ipcMain.handle(
    'chats:send',
    async (
      event,
      projectId: number,
      chatId: number | null,
      text: string,
      taskId: number | null,
      options: MessageOptions
    ) => {
      const window = event.sender
      const { id } = window
      const controller = new AbortController()
      const stop = (): void => controller.abort()
      sending.set(id, controller)
      // Without its page, nobody could stop Claude or answer what it asks.
      window.once('destroyed', stop)
      window.once('did-navigate', stop)
      try {
        return {
          ok: true,
          chatId: await sendMessage(
            projectId,
            chatId,
            text,
            taskId,
            options,
            controller.signal,
            (request, signal) => askUser(window, request, signal),
            (items) => {
              if (!window.isDestroyed()) window.send('chats:progress', items)
            }
          )
        }
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
          stopped: error instanceof StoppedError
        }
      } finally {
        window.off('destroyed', stop)
        window.off('did-navigate', stop)
        if (sending.get(id) === controller) sending.delete(id)
      }
    }
  )
  ipcMain.handle('chats:stop', (event) => sending.get(event.sender.id)?.abort())
}

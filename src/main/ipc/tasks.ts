import { ipcMain } from 'electron'
import type { Resolution } from '../../preload/index.d'
import { listTasks, resolveTask } from '../tasks'

export function registerTasksIPC(): void {
  ipcMain.handle('tasks:list', (_, projectId: number | null) => listTasks(projectId))
  ipcMain.handle(
    'tasks:resolve',
    (_, projectId: number, taskId: number, status: Resolution, comment: string) => {
      try {
        resolveTask(projectId, taskId, status, comment.trim())
        return { ok: true }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    }
  )
}

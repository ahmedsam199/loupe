import { ipcMain } from 'electron'
import type { Resolution } from '../../preload/index.d'
import { toResult } from '../result'
import { listTasks, resolveTask } from '../tasks'

export function registerTasksIPC(): void {
  ipcMain.handle('tasks:list', (_, projectId: number | null) => listTasks(projectId))
  ipcMain.handle(
    'tasks:resolve',
    (_, projectId: number, taskId: number, status: Resolution, comment: string) =>
      toResult(() => resolveTask(projectId, taskId, status, comment.trim()))
  )
}

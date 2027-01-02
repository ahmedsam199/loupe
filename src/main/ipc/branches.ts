import { ipcMain } from 'electron'
import type { Branch } from '../../preload/index.d'
import { fetchBranches, listBranches, switchBranch } from '../branches'
import { toResult } from '../result'

export function registerBranchesIPC(): void {
  ipcMain.handle('branches:list', (_, projectId: number) => listBranches(projectId))
  ipcMain.handle('branches:fetch', (_, projectId: number) =>
    toResult(() => fetchBranches(projectId))
  )
  ipcMain.handle('branches:switch', (_, projectId: number, branch: Branch) =>
    toResult(() => switchBranch(projectId, branch))
  )
}

import { ipcMain } from 'electron'
import { answerApproval, listApprovals } from '../approvals'

export function registerApprovalsIPC(): void {
  ipcMain.handle('approvals:list', (event) => listApprovals(event.sender))
  ipcMain.handle('approvals:answer', (event, id: number, allowed: boolean) =>
    answerApproval(event.sender, id, allowed)
  )
}

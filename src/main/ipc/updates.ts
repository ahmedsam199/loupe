import { BrowserWindow, ipcMain } from 'electron'
import { toResult } from '../result'
import { checkForUpdates, getAppInfo, getUpdate, installUpdate } from '../updates'
import { isClaudeWorking } from './chats'

export function registerUpdatesIPC(): void {
  ipcMain.handle('app:info', () => getAppInfo())
  ipcMain.handle('updates:get', () => getUpdate())
  ipcMain.handle('updates:check', () => toResult(() => checkForUpdates()))
  ipcMain.handle('updates:install', (event) =>
    installUpdate(BrowserWindow.fromWebContents(event.sender)!, isClaudeWorking())
  )
}

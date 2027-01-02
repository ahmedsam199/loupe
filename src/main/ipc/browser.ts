import { ipcMain } from 'electron'
import type { BrowserInput } from '../../preload/index.d'
import { getDevTools, openPage, watchPage } from '../browser'
import { getPage, sendInput } from '../browser-panel'
import { toResult } from '../result'

export function registerBrowserIPC(): void {
  ipcMain.handle('browser:page', (_, projectId: number) => getPage(projectId))
  ipcMain.handle('browser:open', (_, projectId: number, url: string) =>
    toResult(() => openPage(projectId, url))
  )
  ipcMain.handle('browser:watch', (_, projectId: number, isWatching: boolean) =>
    watchPage(projectId, isWatching)
  )
  ipcMain.handle('browser:input', async (_, projectId: number, input: BrowserInput) =>
    sendInput(await getDevTools(projectId), input)
  )
}

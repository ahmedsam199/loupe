import { BrowserWindow, ipcMain } from 'electron'
import { createProject, listProjects } from '../projects'

export function registerProjectsIPC(): void {
  ipcMain.handle('projects:list', () => listProjects())
  ipcMain.handle('projects:create', (event) =>
    createProject(BrowserWindow.fromWebContents(event.sender)!)
  )
}

import { app, shell, BrowserWindow, ipcMain, Menu } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { answerApproval, askUser, listApprovals } from './approvals'
import { fetchBranches, listBranches, switchBranch } from './branches'
import { getDevTools, openPage, watchPage } from './browser'
import { getPage, sendInput } from './browser-panel'
import { StoppedError } from './claude'
import { listChats, listMessages, sendMessage } from './chats'
import { migrateDatabase } from './db'
import type { Branch, BrowserInput, NewImage, Resolution } from '../preload/index.d'
import type { MessageOptions } from '../shared/message-options'
import { addImage, readImage } from './images'
import { createProject, listProjects } from './projects'
import { toResult } from './result'
import { listTasks, resolveTask } from './tasks'
import { loadTerminalPath } from './terminal-path'
import { stopAllScripts } from './tools/scripts'
import { checkForUpdates, getAppInfo, getUpdate, installUpdate, watchForUpdates } from './updates'

// Can take a second, so it starts before anything needs it.
void loadTerminalPath()

// The message each window is waiting on, by the id of its web contents.
const sending = new Map<number, AbortController>()

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Right-clicking an image in the chat offers to copy or save it.
  mainWindow.webContents.on('context-menu', (_, { mediaType, srcURL, x, y }) => {
    if (mediaType !== 'image') return
    Menu.buildFromTemplate([
      { label: 'Copy image', click: () => mainWindow.webContents.copyImageAt(x, y) },
      { label: 'Save image as…', click: () => mainWindow.webContents.downloadURL(srcURL) }
    ]).popup({ window: mainWindow })
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  migrateDatabase()

  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  ipcMain.handle('projects:list', () => listProjects())
  ipcMain.handle('projects:create', (event) =>
    createProject(BrowserWindow.fromWebContents(event.sender)!)
  )
  ipcMain.handle('branches:list', (_, projectId: number) => listBranches(projectId))
  ipcMain.handle('branches:fetch', (_, projectId: number) => toResult(fetchBranches(projectId)))
  ipcMain.handle('branches:switch', (_, projectId: number, branch: Branch) =>
    toResult(switchBranch(projectId, branch))
  )
  ipcMain.handle('browser:page', (_, projectId: number) => getPage(projectId))
  ipcMain.handle('browser:open', (_, projectId: number, url: string) =>
    toResult(openPage(projectId, url))
  )
  ipcMain.handle('browser:watch', (_, projectId: number, isWatching: boolean) =>
    watchPage(projectId, isWatching)
  )
  ipcMain.handle('browser:input', async (_, projectId: number, input: BrowserInput) =>
    sendInput(await getDevTools(projectId), input)
  )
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
  ipcMain.handle('chats:list', (_, projectId: number | null) => listChats(projectId))
  ipcMain.handle('chats:messages', (_, chatId: number) => listMessages(chatId))
  ipcMain.handle('images:add', (_, projectId: number, image: NewImage) => {
    try {
      return { ok: true, path: addImage(projectId, image) }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  })
  ipcMain.handle('images:read', (_, projectId: number, path: string) => readImage(projectId, path))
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

  ipcMain.handle('approvals:list', (event) => listApprovals(event.sender))
  ipcMain.handle('approvals:answer', (event, id: number, allowed: boolean) =>
    answerApproval(event.sender, id, allowed)
  )

  ipcMain.handle('app:info', () => getAppInfo())
  ipcMain.handle('updates:get', () => getUpdate())
  ipcMain.handle('updates:check', () => toResult(checkForUpdates()))
  ipcMain.handle('updates:install', (event) =>
    installUpdate(BrowserWindow.fromWebContents(event.sender)!, sending.size > 0)
  )

  createWindow()
  watchForUpdates()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Servers Claude started would otherwise outlive the app.
app.on('will-quit', stopAllScripts)

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.

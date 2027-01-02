import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type { Api, AppUpdate, BrowserChange, NewImage, ProgressItem } from './index.d'

// Custom APIs for renderer
const api: Api = {
  listProjects: () => ipcRenderer.invoke('projects:list'),
  createProject: () => ipcRenderer.invoke('projects:create'),
  listBranches: (projectId) => ipcRenderer.invoke('branches:list', projectId),
  fetchBranches: (projectId) => ipcRenderer.invoke('branches:fetch', projectId),
  switchBranch: (projectId, branch) => ipcRenderer.invoke('branches:switch', projectId, branch),
  getBrowserPage: (projectId) => ipcRenderer.invoke('browser:page', projectId),
  openInBrowser: (projectId, url) => ipcRenderer.invoke('browser:open', projectId, url),
  watchBrowser: (projectId, isWatching) =>
    ipcRenderer.invoke('browser:watch', projectId, isWatching),
  sendBrowserInput: (projectId, input) => ipcRenderer.invoke('browser:input', projectId, input),
  onBrowserChanged: (listener) => {
    const handler = (_: IpcRendererEvent, projectId: number, change: BrowserChange): void =>
      listener(projectId, change)
    ipcRenderer.on('browser:changed', handler)
    return () => ipcRenderer.off('browser:changed', handler)
  },
  listTasks: (projectId) => ipcRenderer.invoke('tasks:list', projectId),
  resolveTask: (projectId, taskId, status, comment) =>
    ipcRenderer.invoke('tasks:resolve', projectId, taskId, status, comment),
  listChats: (projectId) => ipcRenderer.invoke('chats:list', projectId),
  listMessages: (chatId) => ipcRenderer.invoke('chats:messages', chatId),
  addImage: async (projectId, file) => {
    const path = webUtils.getPathForFile(file)
    const image: NewImage = path
      ? { path }
      : { name: file.name, data: new Uint8Array(await file.arrayBuffer()) }
    return ipcRenderer.invoke('images:add', projectId, image)
  },
  readImage: (projectId, path) => ipcRenderer.invoke('images:read', projectId, path),
  sendMessage: (projectId, chatId, text, taskId, options) =>
    ipcRenderer.invoke('chats:send', projectId, chatId, text, taskId, options),
  onProgress: (listener) => {
    const handler = (_: IpcRendererEvent, items: ProgressItem[]): void => listener(items)
    ipcRenderer.on('chats:progress', handler)
    return () => ipcRenderer.off('chats:progress', handler)
  },
  stopMessage: () => ipcRenderer.invoke('chats:stop'),
  listApprovals: () => ipcRenderer.invoke('approvals:list'),
  answerApproval: (id, allowed) => ipcRenderer.invoke('approvals:answer', id, allowed),
  onApprovalsChanged: (listener) => {
    const handler = (): void => listener()
    ipcRenderer.on('approvals:changed', handler)
    return () => ipcRenderer.off('approvals:changed', handler)
  },
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  getUpdate: () => ipcRenderer.invoke('updates:get'),
  checkForUpdates: () => ipcRenderer.invoke('updates:check'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
  onUpdateChanged: (listener) => {
    const handler = (_: IpcRendererEvent, update: AppUpdate | null): void => listener(update)
    ipcRenderer.on('updates:changed', handler)
    return () => ipcRenderer.off('updates:changed', handler)
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}

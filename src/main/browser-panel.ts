import { setTimeout as wait } from 'timers/promises'
import { BrowserWindow, type Debugger, type WebContents } from 'electron'
import type { BrowserChange, BrowserInput, BrowserPage } from '../preload/index.d'
import { isLocal } from './tools/http'

// The panel shows a live picture of a project's browser. The browser itself stays invisible and
// the same size, so looking at it can't change what Claude is testing.

const ABORTED = -3
const INPUT_METHODS = {
  mouse: 'Input.dispatchMouseEvent',
  key: 'Input.dispatchKeyEvent',
  text: 'Input.insertText'
}

const pages = new Map<number, BrowserPage>()

function notify(projectId: number, change: BrowserChange): void {
  BrowserWindow.getAllWindows()[0]?.webContents.send('browser:changed', projectId, change)
}

// The page a project's browser is on, or null before the first one.
export function getPage(projectId: number): BrowserPage | null {
  return pages.get(projectId) ?? null
}

// Reports every page the browser goes to and, while it is being watched, every picture of it.
export function reportChanges(projectId: number, webContents: WebContents): void {
  const setPage = (url: string, error: string | null): void => {
    if (url === 'about:blank') return // always followed by another page
    const page = { url, error }
    pages.set(projectId, page)
    notify(projectId, { kind: 'page', page })
  }
  webContents.on('did-navigate', (_, url) => setPage(url, null))
  webContents.on('did-navigate-in-page', (_, url, isMainFrame) => {
    if (isMainFrame) setPage(url, null)
  })
  webContents.on('did-fail-load', (_, code, description, url, isMainFrame) => {
    if (!isMainFrame || code === ABORTED) return
    setPage(url, isLocal(url) ? description : 'It is not on this computer, so it was blocked.')
  })

  webContents.debugger.on('message', (_, method, params) => {
    if (method !== 'Page.screencastFrame') return
    notify(projectId, { kind: 'picture', data: params.data })
    // Asks for the next one.
    webContents.debugger
      .sendCommand('Page.screencastFrameAck', { sessionId: params.sessionId })
      .catch(() => {}) // the page is gone
  })
}

// Opens the panel, as Claude starts to use the browser.
export function showPanel(projectId: number): void {
  notify(projectId, { kind: 'started' })
}

// Shows where on the page Claude clicks or types.
export function showPointer(projectId: number, point: { x: number; y: number }): void {
  notify(projectId, { kind: 'pointer', ...point })
}

export async function watch(devTools: Debugger, isWatching: boolean): Promise<void> {
  if (!isWatching) {
    await devTools.sendCommand('Page.stopScreencast')
    return
  }
  const start = (): Promise<void> =>
    devTools.sendCommand('Page.startScreencast', { format: 'jpeg', quality: 80 })
  // Chromium refuses for an instant as it goes to another page, which Claude often just did.
  await start().catch(() => wait(100).then(start))
}

// Passes on what the user does in the panel, such as signing in.
export async function sendInput(
  devTools: Debugger,
  { kind, ...input }: BrowserInput
): Promise<void> {
  await devTools.sendCommand(INPUT_METHODS[kind], input)
}

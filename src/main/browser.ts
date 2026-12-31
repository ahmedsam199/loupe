import { setTimeout as wait } from 'timers/promises'
import { BrowserWindow, session, WebContentsView, type Debugger } from 'electron'
import { toPageText } from './page-text'
import { isLocal } from './tools/http'

const PAGE_SIZE = { width: 1280, height: 800 }
const LOAD_TIMEOUT_MS = 30_000
// For scripts that fill the page, or go to another one, right after it has loaded.
const SETTLE_MS = 500
const DRAW_TRIES = 20
const MAX_ERRORS = 50

interface Browser {
  view: WebContentsView
  // What went wrong on the page since it was last read. A set, as errors often repeat.
  errors: Set<string>
}

// The browser Claude tests each project's website in, by project id. Kept until the app quits.
const browsers = new Map<number, Browser>()

function createBrowser(projectId: number): Browser {
  const errors = new Set<string>()
  const addError = (error: string): void => {
    if (errors.size < MAX_ERRORS) errors.add(error.slice(0, 500))
  }

  // Each project has its own logins, which "persist:" keeps after a restart.
  const projectSession = session.fromPartition(`persist:browser-${projectId}`)
  // A page may load fonts or scripts from the web, but no link or redirect can leave this computer.
  projectSession.webRequest.onBeforeRequest(({ resourceType, url }, callback) =>
    callback({ cancel: resourceType === 'mainFrame' && !isLocal(url) })
  )
  projectSession.webRequest.onCompleted(({ method, url, statusCode }) => {
    if (statusCode >= 400) addError(`${method} ${url} answered ${statusCode}`)
  })
  projectSession.webRequest.onErrorOccurred(({ method, url, error }) => {
    // Pages cancel their own requests all the time.
    if (error !== 'net::ERR_ABORTED') addError(`${method} ${url} failed: ${error}`)
  })
  // A page gets what it asks for, such as the camera, but can't open other programs.
  projectSession.setPermissionRequestHandler((_page, permission, callback) =>
    callback(permission !== 'openExternal')
  )
  projectSession.on('will-download', (event) => event.preventDefault())

  const view = new WebContentsView({
    // Opening a page must not take the cursor away from what the user is typing.
    webPreferences: { session: projectSession, focusOnNavigation: false }
  })
  view.setBounds({ x: 0, y: 0, ...PAGE_SIZE })
  view.setVisible(false)
  // Uncaught errors are logged too.
  view.webContents.on('console-message', ({ level, message }) => {
    if (level === 'error') addError(message)
  })
  // Links that open a new tab open here instead, as there is only one.
  view.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocal(url)) view.webContents.loadURL(url).catch(() => {}) // the page shows the error
    return { action: 'deny' }
  })
  return { view, errors }
}

function getOpenPage(projectId: number): Browser {
  const browser = browsers.get(projectId)
  const url = browser?.view.webContents.getURL()
  if (!browser || !url) throw new Error('Open a page first.')
  if (!isLocal(url)) {
    throw new Error(
      `The page tried to go to ${url}. That was blocked, because it is not on this computer. Open another page to continue.`
    )
  }
  return browser
}

// Needs a page to be open.
async function getDevTools({ view }: Browser): Promise<Debugger> {
  const devTools = view.webContents.debugger
  if (!devTools.isAttached()) {
    devTools.attach()
    // Otherwise Chromium slows the page down and doesn't draw it, as nobody can see it.
    await devTools.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true })
  }
  return devTools
}

// Resolves once the page has loaded.
export async function openPage(projectId: number, url: string): Promise<void> {
  if (!isLocal(url)) {
    throw new Error('Only http(s) addresses on this computer can be opened, such as localhost.')
  }
  const browser = browsers.get(projectId) ?? createBrowser(projectId)
  browsers.set(projectId, browser)
  // Pages are only drawn in a window, even while invisible. Adding one twice does nothing.
  BrowserWindow.getAllWindows()[0].contentView.addChildView(browser.view)

  browser.errors.clear()
  const isLoaded = await Promise.race([
    browser.view.webContents.loadURL(url).then(() => true),
    wait(LOAD_TIMEOUT_MS, false)
  ])
  if (!isLoaded) throw new Error('The page was still loading after 30 seconds.')
  await getDevTools(browser)
  await wait(SETTLE_MS)
}

export function getPageUrl(projectId: number): string {
  return getOpenPage(projectId).view.webContents.getURL()
}

export interface PageContent {
  title: string
  text: string
  errors: string[]
}

export async function readPage(projectId: number): Promise<PageContent> {
  const browser = getOpenPage(projectId)
  const { view, errors } = browser
  const devTools = await getDevTools(browser)
  const { nodes } = await devTools.sendCommand('Accessibility.getFullAXTree')
  const content = {
    title: view.webContents.getTitle(),
    text: toPageText(nodes),
    errors: [...errors]
  }
  errors.clear()
  return content
}

// Resolves to a JPEG.
export async function takeScreenshot(projectId: number): Promise<Buffer> {
  const { webContents } = getOpenPage(projectId).view
  for (let tries = 1; ; tries++) {
    try {
      return (await webContents.capturePage()).toJPEG(80)
    } catch (error) {
      // A new page may not have been drawn yet.
      if (tries === DRAW_TRIES) throw error
      await wait(100)
    }
  }
}

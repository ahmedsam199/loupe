import { setTimeout as wait } from 'timers/promises'
import { BrowserWindow, session, WebContentsView, type Debugger } from 'electron'
import { reportChanges, showPointer } from './browser-panel'
import { toPageText } from './page-text'
import { PAGE_SIZE } from '../shared/browser'
import { isLocal } from './tools/http'

const LOAD_TIMEOUT_MS = 30_000
// For scripts that change the page, or go to another one, right after it has loaded or a click.
const SETTLE_MS = 500
const DRAW_TRIES = 20
const MAX_ERRORS = 50

// Real pop-ups would open on the user's screen and wait there. Logged as errors to be reported.
const ANSWER_POPUPS = `{
  const report = console.error.bind(console)
  window.alert = (text) => report('Pop-up: ' + text)
  window.confirm = (text) => {
    report('Pop-up, answered with OK: ' + text)
    return true
  }
  window.prompt = (text, answer = '') => {
    report('Pop-up, answered with "' + answer + '": ' + text)
    return answer
  }
}`

interface Browser {
  view: WebContentsView
  devTools: Promise<Debugger>
  // What went wrong on the page since it was last read, and its pop-ups. A set, as errors often
  // repeat.
  errors: Set<string>
}

// The browser Claude tests each project's website in, by project id. Kept until the app quits.
const browsers = new Map<number, Browser>()

async function connectDevTools({ webContents }: WebContentsView): Promise<Debugger> {
  // They need a page to connect to.
  await webContents.loadURL('about:blank')
  const devTools = webContents.debugger
  devTools.attach()
  // Otherwise Chromium slows pages down and doesn't draw them, as nobody can see them.
  await devTools.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true })
  await devTools.sendCommand('Page.enable')
  await devTools.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: ANSWER_POPUPS })
  await devTools.sendCommand('Page.setInterceptFileChooserDialog', { enabled: true })
  return devTools
}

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
    webPreferences: {
      session: projectSession,
      focusOnNavigation: false,
      disableDialogs: true // those ANSWER_POPUPS can't reach, in frames of other websites
    }
  })
  view.setBounds({ x: 0, y: 0, ...PAGE_SIZE })
  view.setVisible(false)
  // Uncaught errors are logged too.
  view.webContents.on('console-message', ({ level, message }) => {
    if (level === 'error') addError(message)
  })
  view.webContents.debugger.on('message', (_, method) => {
    if (method === 'Page.fileChooserOpened') addError('The page asked for a file. None was chosen.')
  })
  // Leave pages that ask to stay, such as those with unsaved changes.
  view.webContents.on('will-prevent-unload', (event) => event.preventDefault())
  // Links that open a new tab open here instead, as there is only one.
  view.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocal(url)) view.webContents.loadURL(url).catch(() => {}) // the page shows the error
    return { action: 'deny' }
  })
  reportChanges(projectId, view.webContents)
  return { view, devTools: connectDevTools(view), errors }
}

function getOpenPage(projectId: number): Browser {
  const browser = browsers.get(projectId)
  const url = browser?.view.webContents.getURL()
  if (!browser || !url || url === 'about:blank') throw new Error('Open a page first.')
  if (!isLocal(url)) {
    throw new Error(
      `The page tried to go to ${url}. That was blocked, because it is not on this computer. Open another page to continue.`
    )
  }
  return browser
}

export async function getDevTools(projectId: number): Promise<Debugger> {
  const browser = browsers.get(projectId)
  if (!browser) throw new Error('Open a page first.')
  return browser.devTools
}

// Waits for what a click or a script started, such as going to another page.
async function settle({ view }: Browser): Promise<void> {
  for (let waited = 0; waited < LOAD_TIMEOUT_MS; waited += SETTLE_MS) {
    await wait(SETTLE_MS)
    if (!view.webContents.isLoadingMainFrame()) return
  }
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

  await browser.devTools
  // Without this, an address with a # would only scroll or change the page that is open.
  await browser.view.webContents.loadURL('about:blank')
  browser.errors.clear()
  const isLoaded = await Promise.race([
    browser.view.webContents.loadURL(url).then(() => true),
    wait(LOAD_TIMEOUT_MS, false)
  ])
  if (!isLoaded) throw new Error('The page was still loading after 30 seconds.')
  await settle(browser)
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
  const { view, devTools, errors } = getOpenPage(projectId)
  const { nodes } = await (await devTools).sendCommand('Accessibility.getFullAXTree')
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

// The functions below take an element's number in the page's text. Chromium's own errors say
// what is wrong with one, such as that it is gone.

// Brings an element into view and returns its middle, which the panel points at.
async function pointAt(
  projectId: number,
  devTools: Debugger,
  element: number
): Promise<{ x: number; y: number }> {
  await devTools.sendCommand('DOM.scrollIntoViewIfNeeded', { backendNodeId: element })
  const { quads } = await devTools.sendCommand('DOM.getContentQuads', { backendNodeId: element })
  // Opposite corners. Text over several lines has more than one box.
  const [left, top, , , right, bottom] = quads[0]
  const point = { x: (left + right) / 2, y: (top + bottom) / 2 }
  showPointer(projectId, point)
  return point
}

export async function clickElement(projectId: number, element: number): Promise<void> {
  const browser = getOpenPage(projectId)
  const devTools = await browser.devTools
  const point = await pointAt(projectId, devTools, element)
  await devTools.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point })
  for (const type of ['mousePressed', 'mouseReleased']) {
    await devTools.sendCommand('Input.dispatchMouseEvent', {
      type,
      ...point,
      button: 'left',
      clickCount: 1
    })
  }
  await settle(browser)
}

// Replaces what is in the field.
export async function typeText(
  projectId: number,
  element: number,
  text: string,
  pressEnter: boolean
): Promise<void> {
  const browser = getOpenPage(projectId)
  const devTools = await browser.devTools
  await pointAt(projectId, devTools, element)
  await devTools.sendCommand('DOM.focus', { backendNodeId: element })
  await devTools.sendCommand('Input.dispatchKeyEvent', {
    type: 'keyDown',
    commands: ['selectAll']
  })
  await devTools.sendCommand('Input.insertText', { text: '' })
  // One key at a time, as date fields need.
  for (const key of text) {
    await devTools.sendCommand('Input.dispatchKeyEvent', {
      type: 'char',
      text: key === '\n' ? '\r' : key
    })
  }
  if (pressEnter) {
    const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
    await devTools.sendCommand('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...enter })
    await devTools.sendCommand('Input.dispatchKeyEvent', { type: 'keyUp', ...enter })
  }
  await settle(browser)
}

// Runs in the page, on the list. Its options open outside the page, where clicks can't reach.
const SELECT_OPTION = `function (name) {
  const option = [...(this.options ?? [])].find(({ label }) => label.trim() === name)
  if (!option || option.disabled || this.disabled) return false
  option.selected = true
  this.dispatchEvent(new Event('input', { bubbles: true }))
  this.dispatchEvent(new Event('change', { bubbles: true }))
  return true
}`

export async function selectOption(
  projectId: number,
  element: number,
  option: string
): Promise<void> {
  const browser = getOpenPage(projectId)
  const devTools = await browser.devTools
  await pointAt(projectId, devTools, element)
  const { object } = await devTools.sendCommand('DOM.resolveNode', { backendNodeId: element })
  const { result } = await devTools.sendCommand('Runtime.callFunctionOn', {
    objectId: object.objectId,
    functionDeclaration: SELECT_OPTION,
    arguments: [{ value: option }]
  })
  if (!result.value) throw new Error(`"${option}" can't be chosen there.`)
  await settle(browser)
}

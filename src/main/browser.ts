import { setTimeout as wait } from 'timers/promises'
import { BrowserWindow, session, WebContentsView, type Debugger } from 'electron'
import { reportChanges, showPointer, watch } from './browser-panel'
import { toPageText } from './page-text'
import { PAGE_SIZE } from '../shared/browser'
import { isLocal } from './tools/http'

const LOAD_TIMEOUT_MS = 30_000
// A page that is stuck, such as in an endless loop, never answers.
const ANSWER_TIMEOUT_MS = 30_000
// For scripts that change the page, or go to another one, right after it has loaded or a click.
const SETTLE_MS = 500
const DRAW_TRIES = 20
const LEAVE_TRIES = 20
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
// The projects whose browser is shown in the panel, also once it is replaced.
const watched = new Set<number>()

// Resolves to undefined if it takes too long.
async function within<T>(ms: number, promise: Promise<T>): Promise<T | undefined> {
  const timer = new AbortController()
  try {
    return await Promise.race([
      promise,
      wait(ms, undefined, { signal: timer.signal }).catch(() => undefined)
    ])
  } finally {
    timer.abort()
  }
}

// Waits for the page to answer. One that doesn't would block everything after it too, so its
// browser is closed, and the next page opens in a new one. Logins are kept.
async function answerFrom<T>(projectId: number, browser: Browser, answer: Promise<T>): Promise<T> {
  const result = await within(
    ANSWER_TIMEOUT_MS,
    answer.then((value) => ({ value }))
  )
  if (result) return result.value

  if (browsers.get(projectId) === browser) {
    browsers.delete(projectId)
    const { view } = browser
    for (const window of BrowserWindow.getAllWindows()) window.contentView.removeChildView(view)
    // A page in an endless loop would keep running.
    view.webContents.forcefullyCrashRenderer()
    view.webContents.close()
  }
  throw new Error(
    'The page stopped answering for 30 seconds, so the browser was restarted. Open a page to continue. If the same page does this again, it may be stuck in an endless loop: report that and go on with the rest.'
  )
}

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
  const devTools = connectDevTools(view).then(async (connected) => {
    // Claude can go on without the picture.
    if (watched.has(projectId)) await watch(connected, true).catch(() => {})
    return connected
  })
  return { view, devTools, errors }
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

// Starts or stops sending the panel a live picture of the page.
export async function watchPage(projectId: number, isWatching: boolean): Promise<void> {
  if (isWatching) watched.add(projectId)
  else watched.delete(projectId)
  // Without a browser, as after a restart, the next one starts by itself.
  if (browsers.has(projectId)) await watch(await getDevTools(projectId), isWatching)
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

// Whether a page went somewhere else before it had loaded, such as by redirecting itself.
function isInterrupted(error: unknown): boolean {
  return (error as { code?: string }).code === 'ERR_ABORTED'
}

// Goes to an empty page. The page being left can redirect itself right then, which wins.
async function leavePage(projectId: number, browser: Browser): Promise<void> {
  for (let tries = 1; ; tries++) {
    try {
      return await answerFrom(projectId, browser, browser.view.webContents.loadURL('about:blank'))
    } catch (error) {
      // Only Chromium's own errors have a code. It also refuses for an instant after a redirect.
      if (!(error as { code?: string }).code || tries === LEAVE_TRIES) throw error
      await wait(100)
    }
  }
}

// Resolves once the page, or the one it redirects to, has loaded.
export async function openPage(projectId: number, url: string): Promise<void> {
  if (!isLocal(url)) {
    throw new Error('Only http(s) addresses on this computer can be opened, such as localhost.')
  }
  const browser = browsers.get(projectId) ?? createBrowser(projectId)
  browsers.set(projectId, browser)
  // Pages are only drawn in a window, even while invisible. Adding one twice does nothing.
  BrowserWindow.getAllWindows()[0].contentView.addChildView(browser.view)

  await answerFrom(projectId, browser, browser.devTools)
  // Without this, an address with a # would only scroll or change the page that is open.
  await leavePage(projectId, browser)
  browser.errors.clear()
  const { webContents } = browser.view
  let interruption: unknown
  const isLoaded = await within(
    LOAD_TIMEOUT_MS,
    webContents.loadURL(url).then(
      () => true,
      (error) => {
        if (!isInterrupted(error)) throw error
        interruption = error
        return true
      }
    )
  )
  if (!isLoaded) throw new Error('The page was still loading after 30 seconds.')
  await settle(browser)
  // It was not a redirect, but something without a page, such as a download.
  if (interruption && webContents.getURL() === 'about:blank') throw interruption
}

export function getPageUrl(projectId: number): string {
  return getOpenPage(projectId).view.webContents.getURL()
}

export interface PageContent {
  title: string
  text: string
  errors: string[]
}

// Sends the page a DevTools command.
async function send(
  projectId: number,
  browser: Browser,
  command: string,
  params?: object
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as Electron types the answers
): Promise<any> {
  const devTools = await answerFrom(projectId, browser, browser.devTools)
  return answerFrom(projectId, browser, devTools.sendCommand(command, params))
}

export async function readPage(projectId: number): Promise<PageContent> {
  const browser = getOpenPage(projectId)
  const { view, errors } = browser
  const { nodes } = await send(projectId, browser, 'Accessibility.getFullAXTree')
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
  const browser = getOpenPage(projectId)
  for (let tries = 1; ; tries++) {
    try {
      const { webContents } = browser.view
      const image = await within(ANSWER_TIMEOUT_MS, webContents.capturePage())
      if (image) return image.toJPEG(80)
    } catch (error) {
      // A new page may not have been drawn yet.
      if (tries === DRAW_TRIES) throw error
      await wait(100)
      continue
    }
    // Chromium also draws nothing when it can't, though the page itself still works.
    throw new Error('The page was not drawn within 30 seconds. Use read_page instead.')
  }
}

// The functions below take an element's number in the page's text. Chromium's own errors say
// what is wrong with one, such as that it is gone.

// Brings an element into view and returns its middle, which the panel points at.
async function pointAt(
  projectId: number,
  browser: Browser,
  element: number
): Promise<{ x: number; y: number }> {
  await send(projectId, browser, 'DOM.scrollIntoViewIfNeeded', { backendNodeId: element })
  const { quads } = await send(projectId, browser, 'DOM.getContentQuads', {
    backendNodeId: element
  })
  // Opposite corners. Text over several lines has more than one box.
  const [left, top, , , right, bottom] = quads[0]
  const point = { x: (left + right) / 2, y: (top + bottom) / 2 }
  showPointer(projectId, point)
  return point
}

export async function clickElement(projectId: number, element: number): Promise<void> {
  const browser = getOpenPage(projectId)
  const point = await pointAt(projectId, browser, element)
  await send(projectId, browser, 'Input.dispatchMouseEvent', { type: 'mouseMoved', ...point })
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send(projectId, browser, 'Input.dispatchMouseEvent', {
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
  await pointAt(projectId, browser, element)
  await send(projectId, browser, 'DOM.focus', { backendNodeId: element })
  await send(projectId, browser, 'Input.dispatchKeyEvent', {
    type: 'keyDown',
    commands: ['selectAll']
  })
  await send(projectId, browser, 'Input.insertText', { text: '' })
  // One key at a time, as date fields need.
  for (const key of text) {
    await send(projectId, browser, 'Input.dispatchKeyEvent', {
      type: 'char',
      text: key === '\n' ? '\r' : key
    })
  }
  if (pressEnter) {
    const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
    await send(projectId, browser, 'Input.dispatchKeyEvent', {
      type: 'keyDown',
      text: '\r',
      ...enter
    })
    await send(projectId, browser, 'Input.dispatchKeyEvent', { type: 'keyUp', ...enter })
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
  await pointAt(projectId, browser, element)
  const { object } = await send(projectId, browser, 'DOM.resolveNode', { backendNodeId: element })
  const { result } = await send(projectId, browser, 'Runtime.callFunctionOn', {
    objectId: object.objectId,
    functionDeclaration: SELECT_OPTION,
    arguments: [{ value: option }]
  })
  if (!result.value) throw new Error(`"${option}" can't be chosen there.`)
  await settle(browser)
}

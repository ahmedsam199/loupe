import { session, WebContentsView } from 'electron'
import { isLocal } from './tools/http'

// The browser Claude tests each project's website in, by project id. Kept until the app quits.
const browsers = new Map<number, WebContentsView>()

function createBrowser(projectId: number): WebContentsView {
  // Each project has its own logins, which "persist:" keeps after a restart.
  const projectSession = session.fromPartition(`persist:browser-${projectId}`)
  // A page may load fonts or scripts from the web, but no link or redirect can leave this computer.
  projectSession.webRequest.onBeforeRequest(({ resourceType, url }, callback) =>
    callback({ cancel: resourceType === 'mainFrame' && !isLocal(url) })
  )
  // A page gets what it asks for, such as the camera, but can't open other programs.
  projectSession.setPermissionRequestHandler((_page, permission, callback) =>
    callback(permission !== 'openExternal')
  )
  projectSession.on('will-download', (event) => event.preventDefault())

  const browser = new WebContentsView({ webPreferences: { session: projectSession } })
  // Links that open a new tab open here instead, as there is only one.
  browser.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocal(url)) browser.webContents.loadURL(url).catch(() => {}) // the page shows the error
    return { action: 'deny' }
  })
  return browser
}

// Resolves once the page has loaded.
export async function openPage(projectId: number, url: string): Promise<void> {
  if (!isLocal(url)) {
    throw new Error('Only http(s) addresses on this computer can be opened, such as localhost.')
  }
  const browser = browsers.get(projectId) ?? createBrowser(projectId)
  browsers.set(projectId, browser)
  await browser.webContents.loadURL(url)
}

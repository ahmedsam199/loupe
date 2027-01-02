import { app, BrowserWindow, dialog, shell } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { AppInfo, AppUpdate } from '../preload/index.d'

const CHECK_INTERVAL = 4 * 60 * 60 * 1000
const { MAIN_VITE_GITHUB_OWNER: owner, MAIN_VITE_GITHUB_REPO: repo } = import.meta.env
const REPOSITORY_URL = `https://github.com/${owner}/${repo}`
const DOWNLOAD_PAGE = `${REPOSITORY_URL}/releases/latest`

// macOS only installs updates of apps signed with an Apple certificate, which this one isn't yet.
const canInstall = process.platform !== 'darwin'

let update: AppUpdate | null = null

export function getAppInfo(): AppInfo {
  return { version: app.getVersion(), repositoryUrl: REPOSITORY_URL }
}

// Null while no update is known.
export function getUpdate(): AppUpdate | null {
  return update
}

function setUpdate(changed: AppUpdate | null): void {
  update = changed
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send('updates:changed', update)
  }
}

// Resolves once any new version is downloaded too.
export async function checkForUpdates(): Promise<void> {
  if (!app.isPackaged) throw new Error('Only the installed app can be updated.')

  const result = await autoUpdater.checkForUpdates()
  await result?.downloadPromise
}

// Looks for updates now and every few hours, and tells every window about them.
// A downloaded update is also installed when the user quits the app.
export function watchForUpdates(): void {
  if (!app.isPackaged) return

  autoUpdater.autoDownload = canInstall
  autoUpdater.on('update-available', ({ version }) => {
    // Later checks find it again after it was downloaded.
    if (update?.version === version && update.status === 'downloaded') return
    setUpdate({ version, status: canInstall ? 'downloading' : 'available' })
  })
  autoUpdater.on('update-downloaded', ({ version }) => setUpdate({ version, status: 'downloaded' }))
  // Such as when offline. The next check tries again.
  autoUpdater.on('error', (error) => {
    console.error('Could not update:', error)
    if (update?.status === 'downloading') setUpdate(null)
  })

  const check = (): void => {
    checkForUpdates().catch(() => {}) // the error event has reported it
  }
  check()
  setInterval(check, CHECK_INTERVAL)
}

// Restarts the app to install the update, or opens its download page.
export async function installUpdate(
  window: BrowserWindow,
  isClaudeWorking: boolean
): Promise<void> {
  if (update?.status === 'available') return shell.openExternal(DOWNLOAD_PAGE)
  if (update?.status !== 'downloaded') return

  if (isClaudeWorking) {
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning',
      message: 'Claude is still working',
      detail: 'Restarting to update stops the answer Claude is working on.',
      buttons: ['Restart', 'Cancel'],
      defaultId: 1,
      cancelId: 1
    })
    if (response !== 0) return
  }
  autoUpdater.quitAndInstall()
}

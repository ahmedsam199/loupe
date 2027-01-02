import { app, BrowserWindow, dialog, shell } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { AppUpdate } from '../preload/index.d'

const CHECK_INTERVAL = 4 * 60 * 60 * 1000
const { MAIN_VITE_GITHUB_OWNER: owner, MAIN_VITE_GITHUB_REPO: repo } = import.meta.env
const DOWNLOAD_PAGE = `https://github.com/${owner}/${repo}/releases/latest`

// macOS only installs updates of apps signed with an Apple certificate, which this one isn't yet.
const canInstall = process.platform !== 'darwin'

let update: AppUpdate | null = null

// Null while no update is ready.
export function getUpdate(): AppUpdate | null {
  return update
}

// Looks for updates now and every few hours, and tells every window when one is ready.
// A downloaded update is also installed when the user quits the app.
export function watchForUpdates(): void {
  if (!app.isPackaged) return

  autoUpdater.autoDownload = canInstall
  autoUpdater.on(canInstall ? 'update-downloaded' : 'update-available', ({ version }) => {
    update = { version, canInstall }
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send('updates:ready', update)
    }
  })
  // Such as when offline. The next check tries again.
  autoUpdater.on('error', (error) => console.error('Could not update:', error))

  const check = (): void => {
    autoUpdater.checkForUpdates().catch(() => {}) // the error event has reported it
  }
  check()
  setInterval(check, CHECK_INTERVAL)
}

// Restarts the app to install the update, or opens its download page.
export async function installUpdate(
  window: BrowserWindow,
  isClaudeWorking: boolean
): Promise<void> {
  if (!update) return
  if (!update.canInstall) return shell.openExternal(DOWNLOAD_PAGE)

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

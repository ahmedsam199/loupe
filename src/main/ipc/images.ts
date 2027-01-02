import { ipcMain } from 'electron'
import type { NewImage } from '../../preload/index.d'
import { addImage, readImage } from '../images'

export function registerImagesIPC(): void {
  ipcMain.handle('images:add', (_, projectId: number, image: NewImage) => {
    try {
      return { ok: true, path: addImage(projectId, image) }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  })
  ipcMain.handle('images:read', (_, projectId: number, path: string) => readImage(projectId, path))
}

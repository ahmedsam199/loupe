import { randomUUID } from 'crypto'
import { mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'fs'
import { basename, extname, join, resolve, sep } from 'path'
import { app } from 'electron'
import { eq } from 'drizzle-orm'
import type { NewImage } from '../preload/index.d'
import { db } from './db'
import { projects } from './db/schema'
import { pathInside } from './tools/paths'

// The formats Claude can see.
const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp'
}
// The chat can also show SVG files that Claude points to.
const SHOWN_TYPES: Record<string, string> = { ...TYPES, '.svg': 'image/svg+xml' }

function getProjectDirectory(projectId: number): string {
  const project = db.select().from(projects).where(eq(projects.id, projectId)).get()
  if (!project) throw new Error('This project no longer exists.')
  return realpathSync(project.projectDirectory)
}

// Holds copies of a project's images that came from outside its folder. Claude can only read
// the project folder and this one, so the rest of the folder an image came from stays private.
export function imagesDirectory(projectId: number): string {
  const directory = join(app.getPath('userData'), 'images', String(projectId))
  mkdirSync(directory, { recursive: true })
  return directory
}

// Makes an image readable by Claude. Returns its path, relative when it is in the project.
export function addImage(projectId: number, image: NewImage): string {
  const projectDirectory = getProjectDirectory(projectId)
  const name = basename(image.path ?? image.name)
  const isFile = image.path === undefined || statSync(image.path).isFile()
  if (!TYPES[extname(name).toLowerCase()] || !isFile) {
    throw new Error(`${name || 'This file'} can't be added. Use a PNG, JPEG, GIF or WebP image.`)
  }

  if (image.path !== undefined) {
    const inside = pathInside(projectDirectory, realpathSync(image.path))
    if (inside !== null) return inside.replaceAll(sep, '/')
  }

  // Messages refer to images as @"path", which a quote would end early.
  const copy = join(
    imagesDirectory(projectId),
    `${randomUUID().slice(0, 8)}-${name.replaceAll('"', '')}`
  )
  writeFileSync(copy, image.path === undefined ? image.data : readFileSync(image.path))
  return copy
}

// Returns an image as a data URL. Only reads what Claude can read too, because the path may
// come from Claude's answer.
export function readImage(projectId: number, path: string): string {
  const projectDirectory = getProjectDirectory(projectId)
  const file = realpathSync(resolve(projectDirectory, path))
  const type = SHOWN_TYPES[extname(file).toLowerCase()]
  const allowed = [projectDirectory, realpathSync(imagesDirectory(projectId))]
  if (!type || allowed.every((directory) => pathInside(directory, file) === null)) {
    throw new Error('This image cannot be shown.')
  }
  return `data:${type};base64,${readFileSync(file, 'base64')}`
}

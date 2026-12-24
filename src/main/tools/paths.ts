import { realpathSync } from 'fs'
import { isAbsolute, relative, resolve, sep } from 'path'

// The path relative to root, or null when it is outside. Pass real paths, so links can't escape.
export function pathInside(root: string, target: string): string | null {
  const path = relative(root, target)
  return path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path) ? null : path
}

// The real path of a folder inside the project. Throws for anything outside, links included.
export function resolveInside(directory: string, folder: string): string {
  const root = realpathSync(directory)
  const target = realpathSync(resolve(root, folder))
  if (pathInside(root, target) === null) {
    throw new Error('That folder is outside the project.')
  }
  return target
}

// Keeps the end, which is where errors and summaries are.
export function keepEnd(text: string, length: number): string {
  return text.length <= length ? text : `[earlier output cut]\n${text.slice(-length)}`
}

export function keepStart(text: string, length: number): string {
  return text.length <= length ? text : `${text.slice(0, length)}\n[the rest was cut]`
}

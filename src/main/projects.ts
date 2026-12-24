import { basename } from 'path'
import { dialog, type BrowserWindow } from 'electron'
import { desc, eq } from 'drizzle-orm'
import type { Project } from '../preload/index.d'
import { db } from './db'
import { projects } from './db/schema'

function toProject(row: typeof projects.$inferSelect): Project {
  // A drive root such as C:\ has no base name.
  return { ...row, name: basename(row.projectDirectory) || row.projectDirectory }
}

// Newest first.
export function listProjects(): Project[] {
  return db.select().from(projects).orderBy(desc(projects.id)).all().map(toProject)
}

// Picking a folder that is already a project returns that project.
export async function createProject(window: BrowserWindow): Promise<Project | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(window, {
    title: 'Choose a project folder',
    buttonLabel: 'Create project',
    properties: ['openDirectory', 'createDirectory']
  })
  if (canceled) return null

  const projectDirectory = filePaths[0]
  db.insert(projects).values({ projectDirectory }).onConflictDoNothing().run()
  return toProject(
    db.select().from(projects).where(eq(projects.projectDirectory, projectDirectory)).get()!
  )
}

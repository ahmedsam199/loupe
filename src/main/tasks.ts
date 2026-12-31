import { and, desc, eq, getTableColumns, sql } from 'drizzle-orm'
import type { Resolution, Task } from '../preload/index.d'
import { db } from './db'
import { chats, tasks } from './db/schema'

export type TaskRow = typeof tasks.$inferSelect

// Open tasks first, then resolved ones, newest first in each. With null, of every project.
export function listTasks(projectId: number | null): Task[] {
  return db
    .select({ ...getTableColumns(tasks), chatId: chats.id })
    .from(tasks)
    .leftJoin(chats, eq(chats.taskId, tasks.id))
    .where(projectId === null ? undefined : eq(tasks.projectId, projectId))
    .orderBy(desc(sql`${tasks.status} = 'open'`), desc(tasks.id))
    .all()
}

export function getTask(projectId: number, taskId: number): TaskRow | undefined {
  return db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.projectId, projectId)))
    .get()
}

export function createTask(projectId: number, title: string, description: string): TaskRow {
  return db.insert(tasks).values({ projectId, title, description }).returning().get()
}

export function resolveTask(
  projectId: number,
  taskId: number,
  status: Resolution,
  resolutionComment: string
): TaskRow {
  if (!resolutionComment.trim()) throw new Error('Say why the task is resolved.')
  const task = getTask(projectId, taskId)
  if (!task) throw new Error(`There is no task #${taskId} in this project.`)
  // Keeps the original reason from being overwritten.
  if (task.status !== 'open') {
    throw new Error(
      `Task #${taskId} is already resolved as ${task.status}: ${task.resolutionComment}`
    )
  }
  return db
    .update(tasks)
    .set({ status, resolutionComment, resolvedAt: new Date() })
    .where(eq(tasks.id, taskId))
    .returning()
    .get()
}

import { join } from 'path'
import { app } from 'electron'
import Database from 'better-sqlite3'
import { isNull } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema'

const sqlite = new Database(join(app.getPath('userData'), 'app.db'))
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })

// Applies any migrations in /drizzle that this database hasn't had yet.
export function migrateDatabase(): void {
  // Relative to out/main, both in development and in the packaged app.
  migrate(db, { migrationsFolder: join(__dirname, '../../drizzle') })
  adoptChatsWithoutProject()
}

// Chats from before projects existed ran in the userData folder. They need a project there,
// because Claude can only resume a session from the folder it started in.
function adoptChatsWithoutProject(): void {
  const orphans = isNull(schema.chats.projectId)
  if (!db.select().from(schema.chats).where(orphans).get()) return

  db.transaction((tx) => {
    const project = tx
      .insert(schema.projects)
      .values({ projectDirectory: app.getPath('userData') })
      .returning()
      .get()
    tx.update(schema.chats).set({ projectId: project.id }).where(orphans).run()
  })
}

import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

const createdAt = integer('created_at', { mode: 'timestamp_ms' })
  .notNull()
  .$defaultFn(() => new Date())

export const projects = sqliteTable('projects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  projectDirectory: text('project_directory').notNull().unique()
})

// Findings Claude reports about a project. Resolved ones are kept, so a later check can see
// what was already fixed or is by design instead of reporting it again.
export const tasks = sqliteTable(
  'tasks',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    status: text('status', { enum: ['open', 'fixed', 'cancelled', 'by_design'] })
      .notNull()
      .default('open'),
    // Why the task was resolved; empty while it is open.
    resolutionComment: text('resolution_comment'),
    resolvedAt: integer('resolved_at', { mode: 'timestamp_ms' }),
    createdAt
  },
  (table) => [index('tasks_project_id_idx').on(table.projectId)]
)

export const chats = sqliteTable(
  'chats',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // Only empty for chats from before projects existed, until migrateDatabase adopts them.
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    // Claude Code session to resume; empty until the first reply arrives.
    sessionId: text('session_id').unique(),
    // Set when the chat is about a task. Each task has at most one chat.
    taskId: integer('task_id')
      .unique()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    createdAt
  },
  (table) => [index('chats_project_id_idx').on(table.projectId)]
)

export const messages = sqliteTable(
  'messages',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    chatId: integer('chat_id')
      .notNull()
      .references(() => chats.id, { onDelete: 'cascade' }),
    from: text('from', { enum: ['you', 'claude'] }).notNull(),
    text: text('text').notNull(),
    createdAt
  },
  (table) => [index('messages_chat_id_idx').on(table.chatId)]
)

import { and, asc, desc, eq, isNull, min } from 'drizzle-orm'
import type { ChatMessage, ChatSummary, ProgressItem } from '../preload/index.d'
import type { MessageOptions } from '../shared/message-options'
import { askClaude } from './claude'
import { db } from './db'
import { chats, messages, projects } from './db/schema'
import { imagesDirectory } from './images'
import { openProjectTools, type AskUser } from './tools'
import { getTask, type TaskRow } from './tasks'

// Newest first, titled with the first message. Task chats are opened from their task instead.
// With null, the chats of every project.
export function listChats(projectId: number | null): ChatSummary[] {
  const first = db
    .select({ messageId: min(messages.id).as('message_id') })
    .from(messages)
    .groupBy(messages.chatId)
    .as('first')

  return db
    .select({
      id: chats.id,
      projectId: projects.id,
      title: messages.text,
      createdAt: chats.createdAt
    })
    .from(chats)
    .innerJoin(projects, eq(projects.id, chats.projectId))
    .innerJoin(messages, eq(messages.chatId, chats.id))
    .innerJoin(first, eq(first.messageId, messages.id))
    .where(
      and(projectId === null ? undefined : eq(chats.projectId, projectId), isNull(chats.taskId))
    )
    .orderBy(desc(chats.id))
    .all()
}

export function listMessages(chatId: number): ChatMessage[] {
  return db
    .select({ id: messages.id, from: messages.from, text: messages.text })
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.id))
    .all()
}

// Tells Claude which task a new chat is about. Later messages resume the same session.
function introduceTask(task: TaskRow, text: string): string {
  return [
    `This chat is about task #${task.id} in this project's task list.`,
    `Title: ${task.title}`,
    `Description: ${task.description}`,
    `Status: ${task.status}`,
    ...(task.resolutionComment ? [`Resolution comment: ${task.resolutionComment}`] : []),
    '',
    text
  ].join('\n')
}

// Sends a message, starting a new chat when chatId is null. Returns the chat's id.
// A taskId makes the new chat that task's chat; it is ignored for an existing chat.
// No messages are saved if Claude fails or is stopped, so the chat always matches what Claude remembers.
// Tasks Claude had already created or resolved by then are kept.
export async function sendMessage(
  projectId: number,
  chatId: number | null,
  text: string,
  taskId: number | null,
  options: MessageOptions,
  signal: AbortSignal,
  askUser: AskUser,
  onProgress: (items: ProgressItem[]) => void
): Promise<number> {
  const project = db.select().from(projects).where(eq(projects.id, projectId)).get()
  if (!project) throw new Error('This project no longer exists.')

  const chat =
    chatId === null ? undefined : db.select().from(chats).where(eq(chats.id, chatId)).get()
  if (chatId !== null && chat?.projectId !== projectId)
    throw new Error('This chat no longer exists.')

  const task = !chat && taskId !== null ? getTask(projectId, taskId) : undefined
  if (!chat && taskId !== null && !task) throw new Error('This task no longer exists.')

  const images = imagesDirectory(projectId)
  const projectTools = await openProjectTools(project, askUser)
  const answer = await askClaude(
    task ? introduceTask(task, text) : text,
    project.projectDirectory,
    images,
    projectTools,
    options,
    signal,
    onProgress,
    chat?.sessionId ?? undefined
  ).finally(projectTools.close)

  return db.transaction((tx) => {
    let id = chat?.id
    if (id === undefined) {
      id = tx
        .insert(chats)
        .values({ projectId, sessionId: answer.sessionId, taskId: task?.id })
        .returning()
        .get().id
    } else {
      tx.update(chats).set({ sessionId: answer.sessionId }).where(eq(chats.id, id)).run()
    }
    tx.insert(messages)
      .values([
        { chatId: id, from: 'you', text },
        { chatId: id, from: 'claude', text: answer.text }
      ])
      .run()
    return id
  })
}

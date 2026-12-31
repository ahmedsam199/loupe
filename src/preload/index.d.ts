import { ElectronAPI } from '@electron-toolkit/preload'
import type { MessageOptions } from '../shared/message-options'

export interface Project {
  id: number
  name: string
  projectDirectory: string
}

export interface Branch {
  name: string
  // The remote it is on, such as origin, or null for a local branch.
  remote: string | null
}

export interface BranchList {
  // Null when a commit is checked out instead of a branch.
  current: string | null
  // Local ones first, latest commit first in each. Remote ones only without a local namesake.
  branches: Branch[]
}

// Of something that has nothing to return.
export type Result = { ok: true } | { ok: false; error: string }

export interface ChatSummary {
  id: number
  projectId: number
  title: string
  createdAt: Date
}

export interface ChatMessage {
  id: number
  from: 'you' | 'claude'
  text: string
}

export interface Task {
  id: number
  projectId: number
  title: string
  description: string
  status: 'open' | 'fixed' | 'cancelled' | 'by_design'
  resolutionComment: string | null
  resolvedAt: Date | null
  createdAt: Date
  // The task's chat, or null until its first message is saved.
  chatId: number | null
}

// How a task was closed.
export type Resolution = Exclude<Task['status'], 'open'>

export type ResolveTaskResult = { ok: true } | { ok: false; error: string }

// Something Claude may only do once the user allows it.
export interface Approval {
  id: number
  // Completes "Claude wants to …".
  action: string
  detail: string
  // What to consider before allowing it.
  warning?: string
  projectName: string
}

// Something Claude wrote or thought, or a tool it used, while working on an answer.
export type ProgressItem =
  | { kind: 'text'; text: string }
  // A summary, only when the message asked to show it.
  | { kind: 'thinking'; text: string }
  | {
      kind: 'step'
      id: string
      label: string
      // Such as a file or search pattern; can be empty.
      detail: string
      status: 'running' | 'done' | 'failed'
    }

export type SendResult =
  { ok: true; chatId: number } | { ok: false; error: string; stopped: boolean }

// An image on disk, or the contents of one that isn't, such as a pasted screenshot.
export type NewImage = { path: string } | { path?: undefined; name: string; data: Uint8Array }

export type AddImageResult = { ok: true; path: string } | { ok: false; error: string }

export interface Api {
  listProjects: () => Promise<Project[]>
  // Asks the user for a folder. Resolves to null if they cancel.
  createProject: () => Promise<Project | null>
  // Remote branches are as of the last fetch. Resolves to null outside a git repository.
  listBranches: (projectId: number) => Promise<BranchList | null>
  // Updates what is known of every remote, without changing the project's files.
  fetchBranches: (projectId: number) => Promise<Result>
  // A remote branch gets a local one that follows it.
  switchBranch: (projectId: number, branch: Branch) => Promise<Result>
  // Open tasks first, then resolved ones, newest first in each. With null, of every project.
  listTasks: (projectId: number | null) => Promise<Task[]>
  // Closes an open task. The comment says why, and later checks by Claude read it.
  resolveTask: (
    projectId: number,
    taskId: number,
    status: Resolution,
    comment: string
  ) => Promise<ResolveTaskResult>
  // Leaves out task chats, which are found through their task. With null, of every project.
  listChats: (projectId: number | null) => Promise<ChatSummary[]>
  listMessages: (chatId: number) => Promise<ChatMessage[]>
  // Makes an image readable by Claude. Resolves to its path, for use in a message.
  addImage: (projectId: number, file: File) => Promise<AddImageResult>
  // Resolves to a data URL.
  readImage: (projectId: number, path: string) => Promise<string>
  // With a null chatId, starts a new chat, which belongs to the task if taskId is set.
  sendMessage: (
    projectId: number,
    chatId: number | null,
    text: string,
    taskId: number | null,
    options: MessageOptions
  ) => Promise<SendResult>
  // Reports everything Claude has done so far for the message being sent, oldest first.
  // Returns a function that stops listening.
  onProgress: (listener: (items: ProgressItem[]) => void) => () => void
  // Stops the message being sent, if there is one. Its sendMessage then resolves as stopped.
  stopMessage: () => Promise<void>
  // What Claude is waiting for the user to allow, oldest first.
  listApprovals: () => Promise<Approval[]>
  answerApproval: (id: number, allowed: boolean) => Promise<void>
  // Returns a function that stops listening.
  onApprovalsChanged: (listener: () => void) => () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}

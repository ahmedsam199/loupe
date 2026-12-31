import { useOutletContext } from 'react-router'
import type { SendMessage } from '@renderer/features/chat/hooks/use-chats'
import type { TaskStatusValue } from '@renderer/features/task/components/TaskList'
import type { Project } from '../../../preload/index.d'

// What the layout keeps for its views, because it has to outlive each of them.
export interface LayoutContext {
  projects: Project[]
  // The project in the address or, where there is none, the last one opened.
  project: Project
  // A message in progress survives moving to another view.
  send: SendMessage
  // The filters survive opening a task and coming back.
  taskStatuses: TaskStatusValue[]
  setTaskStatuses: (statuses: TaskStatusValue[]) => void
  // Of the project above.
  isBrowserOpen: boolean
  toggleBrowser: () => void
}

export function useLayout(): LayoutContext {
  return useOutletContext<LayoutContext>()
}

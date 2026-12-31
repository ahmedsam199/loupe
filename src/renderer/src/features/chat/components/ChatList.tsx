import { useLocation, useNavigate } from 'react-router'
import {
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem
} from '@renderer/components/ui/sidebar'
import { Spinner } from '@renderer/components/ui/spinner'
import { useTasks } from '@renderer/features/task/hooks/use-tasks'
import { formatAge } from '@renderer/lib/format-age'
import { paths } from '@renderer/lib/paths'
import { useChats, type NewMessage } from '../hooks/use-chats'
import { getChatTitle } from '../lib/chat-title'

interface ChatRowProps {
  title: string
  path: string
  // Null while Claude is working on it.
  date: Date | null
}

function ChatRow({ title, path, date }: ChatRowProps): React.JSX.Element {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton asChild size="sm" isActive={pathname === path}>
        <button
          type="button"
          title={title}
          aria-current={pathname === path}
          onClick={() => void navigate(path)}
          className="w-full text-left"
        >
          <span className="min-w-0 flex-1 truncate">{title}</span>
          {date ? (
            <time
              dateTime={date.toISOString()}
              className="shrink-0 text-muted-foreground tabular-nums"
            >
              {formatAge(date)}
            </time>
          ) : (
            <Spinner aria-label="Claude is working" className="size-3.5 text-primary!" />
          )}
        </button>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  )
}

interface ChatListProps {
  projectId: number
  // The message Claude is answering in this project, if any.
  working: NewMessage | null
}

// A project's chats in the sidebar.
export function ChatList({ projectId, working }: ChatListProps): React.JSX.Element {
  const chats = useChats(projectId)
  const tasks = useTasks(projectId)
  const task = tasks.data?.find(({ id }) => id === working?.taskId)

  return (
    <SidebarMenuSub className="mr-0 pr-0">
      {/* Tasks, and chats that aren't saved yet, only have a row while Claude works on them. */}
      {working && task && (
        <ChatRow title={task.title} path={paths.task(projectId, task.id)} date={null} />
      )}
      {working?.chatId === null && working.taskId === null && (
        <ChatRow title={getChatTitle(working.text)} path={paths.newChat(projectId)} date={null} />
      )}
      {chats.data?.map((chat) => (
        <ChatRow
          key={chat.id}
          title={getChatTitle(chat.title)}
          path={paths.chat(projectId, chat.id)}
          date={chat.id === working?.chatId ? null : chat.createdAt}
        />
      ))}
      {chats.data?.length === 0 && !working && (
        <li className="px-2 py-1 text-xs text-muted-foreground">No chats yet</li>
      )}
      {chats.error && <li className="px-2 py-1 text-xs text-destructive">{chats.error.message}</li>}
    </SidebarMenuSub>
  )
}

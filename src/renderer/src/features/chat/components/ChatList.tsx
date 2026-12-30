import { useLocation, useNavigate } from 'react-router'
import {
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem
} from '@renderer/components/ui/sidebar'
import { formatAge } from '@renderer/lib/format-age'
import { paths } from '@renderer/lib/paths'
import { useChats } from '../hooks/use-chats'
import { getChatTitle } from '../lib/chat-title'

// A project's chats in the sidebar.
export function ChatList({ projectId }: { projectId: number }): React.JSX.Element {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const chats = useChats(projectId)

  return (
    <SidebarMenuSub className="mr-0 pr-0">
      {chats.data?.map((chat) => {
        const path = paths.chat(projectId, chat.id)
        const title = getChatTitle(chat.title)
        return (
          <SidebarMenuSubItem key={chat.id}>
            <SidebarMenuSubButton asChild size="sm" isActive={pathname === path}>
              <button
                type="button"
                title={title}
                aria-current={pathname === path}
                onClick={() => void navigate(path)}
                className="w-full text-left"
              >
                <span className="min-w-0 flex-1 truncate">{title}</span>
                <time
                  dateTime={chat.createdAt.toISOString()}
                  className="shrink-0 text-muted-foreground tabular-nums"
                >
                  {formatAge(chat.createdAt)}
                </time>
              </button>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        )
      })}
      {chats.data?.length === 0 && (
        <li className="px-2 py-1 text-xs text-muted-foreground">No chats yet</li>
      )}
      {chats.error && <li className="px-2 py-1 text-xs text-destructive">{chats.error.message}</li>}
    </SidebarMenuSub>
  )
}

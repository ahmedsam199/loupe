import { formatAge } from '@renderer/lib/format-age'
import { useChats } from '../hooks/use-chats'
import { splitImages } from '../lib/image-references'
import { SidebarItem } from './SidebarItem'

function getTitle(message: string): string {
  return splitImages(message).text || 'Image'
}

interface ChatListProps {
  projectId: number
  // The open chat, or null when none in this project is open.
  chatId: number | null
  onSelect: (chatId: number) => void
}

export function ChatList({ projectId, chatId, onSelect }: ChatListProps): React.JSX.Element {
  const chats = useChats(projectId)

  return (
    <div className="mt-0.5 mb-2 flex flex-col gap-0.5">
      {chats.data?.map((chat) => (
        <SidebarItem
          key={chat.id}
          title={getTitle(chat.title)}
          aria-current={chat.id === chatId}
          onClick={() => onSelect(chat.id)}
          className="h-7 pl-8"
        >
          <span className="min-w-0 flex-1 overflow-hidden mask-r-from-85% whitespace-nowrap">
            {getTitle(chat.title)}
          </span>
          <time
            dateTime={chat.createdAt.toISOString()}
            className="shrink-0 text-[0.6875rem] text-muted-foreground tabular-nums"
          >
            {formatAge(chat.createdAt)}
          </time>
        </SidebarItem>
      ))}
      {chats.data?.length === 0 && (
        <p className="py-1 pr-2 pl-8 text-xs text-muted-foreground">No chats yet</p>
      )}
      {chats.error && (
        <p className="py-1 pr-2 pl-8 text-xs text-destructive">{chats.error.message}</p>
      )}
    </div>
  )
}

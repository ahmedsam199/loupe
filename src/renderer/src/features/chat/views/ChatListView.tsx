import { SquarePen } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { Button } from '@renderer/components/ui/button'
import { ErrorAlert } from '@renderer/components/ErrorAlert'
import { ListRow, RowList } from '@renderer/components/ListRow'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@renderer/components/ui/empty'
import { useLayout } from '@renderer/layouts/use-layout'
import { paths } from '@renderer/lib/paths'
import { useChats } from '../hooks/use-chats'
import { getChatTitle } from '../lib/chat-title'

// The chats of the project in the address, or of every project.
export function ChatListView(): React.JSX.Element {
  const { projects, project } = useLayout()
  const navigate = useNavigate()
  const isAll = useParams().projectId === undefined
  const chats = useChats(isAll ? null : project.id)

  return (
    <main className="min-w-0 flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight wrap-anywhere">
            {isAll ? 'All chats' : `Chats in ${project.name}`}
          </h1>
          {!isAll && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void navigate(paths.newChat(project.id))}
            >
              <SquarePen />
              New chat
            </Button>
          )}
        </div>
        {chats.error && <ErrorAlert message={chats.error.message} />}
        {chats.data?.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No chats yet</EmptyTitle>
              <EmptyDescription>Start one with New chat.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        <RowList>
          {chats.data?.map((chat) => (
            <ListRow
              key={chat.id}
              title={getChatTitle(chat.title)}
              projectName={
                isAll ? projects.find(({ id }) => id === chat.projectId)?.name : undefined
              }
              date={chat.createdAt}
              onClick={() => void navigate(paths.chat(chat.projectId, chat.id))}
            />
          ))}
        </RowList>
      </div>
    </main>
  )
}

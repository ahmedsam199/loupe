import { useEffect, useRef } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { useLayout } from '@renderer/layouts/use-layout'
import { paths } from '@renderer/lib/paths'
import { Conversation } from '../components/Conversation'

export function ChatView(): React.JSX.Element {
  const { project, send } = useLayout()
  const navigate = useNavigate()
  const { key } = useLocation()
  const chatParam = useParams().chatId
  const chatId = chatParam === 'new' ? null : Number(chatParam)

  // The address on screen, or null once this view is closed.
  const openKey = useRef<string | null>(null)
  useEffect(() => {
    openKey.current = key
    return () => {
      openKey.current = null
    }
  }, [key])

  if (Number.isNaN(chatId)) return <Navigate to={paths.chats(project.id)} replace />

  return (
    <Conversation
      projectId={project.id}
      chatId={chatId}
      taskId={null}
      send={send}
      // Open the saved chat, unless the user has moved elsewhere while waiting.
      onSaved={(savedId) => {
        if (chatId === null && openKey.current === key) {
          void navigate(paths.chat(project.id, savedId), { replace: true })
        }
      }}
    />
  )
}

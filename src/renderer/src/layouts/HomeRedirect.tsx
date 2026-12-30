import { Navigate } from 'react-router'
import { paths } from '@renderer/lib/paths'
import { useLayout } from './use-layout'

// The app opens on a new chat.
export function HomeRedirect(): React.JSX.Element {
  const { project } = useLayout()
  return <Navigate to={paths.newChat(project.id)} replace />
}

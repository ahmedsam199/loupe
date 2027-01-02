import { Navigate, useNavigate, useParams } from 'react-router'
import { Conversation } from '@renderer/features/chat/components/Conversation'
import { useLayout } from '@renderer/layouts/use-layout'
import { paths } from '@renderer/lib/paths'
import { TaskDetails } from '../components/TaskDetails'
import { TaskHeader } from '../components/TaskHeader'
import { useTasks } from '../hooks/use-tasks'

// A task with its chat.
export function TaskView(): React.JSX.Element | null {
  const { project, send } = useLayout()
  const navigate = useNavigate()
  const { taskId } = useParams()
  const tasks = useTasks(project.id)
  const task = tasks.data?.find(({ id }) => String(id) === taskId)

  // The list also shows why the tasks could not be loaded.
  if (!task) return tasks.isPending ? null : <Navigate to={paths.tasks(project.id)} replace />

  return (
    <Conversation
      key={task.id}
      projectId={project.id}
      chatId={task.chatId}
      taskId={task.id}
      send={send}
      header={
        <TaskHeader
          projectName={project.name}
          task={task}
          onBack={() => void navigate(paths.tasks(project.id))}
        />
      }
      intro={<TaskDetails task={task} />}
    />
  )
}

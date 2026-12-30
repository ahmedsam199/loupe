import { useNavigate, useParams } from 'react-router'
import { useLayout } from '@renderer/layouts/use-layout'
import { paths } from '@renderer/lib/paths'
import { TaskList } from '../components/TaskList'

// The tasks of the project in the address, or of every project.
export function TaskListView(): React.JSX.Element {
  const { projects, project, taskStatuses, setTaskStatuses } = useLayout()
  const navigate = useNavigate()
  const isAll = useParams().projectId === undefined

  return (
    <TaskList
      title={isAll ? 'All tasks' : `Tasks in ${project.name}`}
      projectId={isAll ? null : project.id}
      projects={projects}
      shown={taskStatuses}
      onShownChange={setTaskStatuses}
      onSelect={(task) => void navigate(paths.task(task.projectId, task.id))}
    />
  )
}

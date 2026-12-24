import { ListTodo } from 'lucide-react'
import { SidebarItem } from '@renderer/features/chat/components/SidebarItem'
import { useTasks } from '../hooks/use-tasks'

interface TasksLinkProps {
  projectId: number
  isCurrent: boolean
  onClick: () => void
}

// The sidebar row that opens a project's tasks, with the number still open.
export function TasksLink({ projectId, isCurrent, onClick }: TasksLinkProps): React.JSX.Element {
  const tasks = useTasks(projectId)
  const openCount = tasks.data?.filter(({ status }) => status === 'open').length ?? 0

  return (
    <SidebarItem aria-current={isCurrent} onClick={onClick} className="mt-0.5 h-7 pl-8">
      <ListTodo className="size-3.5!" />
      <span className="min-w-0 flex-1 truncate">Go to tasks</span>
      {openCount > 0 && (
        <span
          aria-label={`${openCount} open`}
          className="text-[0.6875rem] text-muted-foreground tabular-nums"
        >
          {openCount}
        </span>
      )}
    </SidebarItem>
  )
}

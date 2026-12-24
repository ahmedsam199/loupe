import { useTasks } from '../hooks/use-tasks'

// Shows nothing when no tasks are open.
export function OpenTaskCount({ projectId }: { projectId: number }): React.JSX.Element | null {
  const tasks = useTasks(projectId)
  const count = tasks.data?.filter(({ status }) => status === 'open').length ?? 0
  if (count === 0) return null

  const label = `${count} open ${count === 1 ? 'task' : 'tasks'}`
  return (
    <span
      title={label}
      aria-label={label}
      className="ml-auto shrink-0 rounded-full bg-primary/15 px-1.5 text-[0.6875rem] font-medium text-primary tabular-nums"
    >
      {count}
    </span>
  )
}

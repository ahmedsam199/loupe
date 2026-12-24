import { Button } from '@renderer/components/ui/button'
import { formatAge } from '@renderer/lib/format-age'
import type { Task } from '../../../../../preload/index.d'
import { useTasks } from '../hooks/use-tasks'
import { TaskStatus } from './TaskStatus'

export type TaskStatusValue = Task['status']

// The order of the filters and of the groups below them.
const STATUSES: TaskStatusValue[] = ['open', 'fixed', 'cancelled', 'by_design']

interface TaskListProps {
  projectId: number
  projectName: string
  // The statuses whose tasks are listed.
  shown: TaskStatusValue[]
  onShownChange: (shown: TaskStatusValue[]) => void
  onSelect: (taskId: number) => void
}

export function TaskList({
  projectId,
  projectName,
  shown,
  onShownChange,
  onSelect
}: TaskListProps): React.JSX.Element {
  const tasks = useTasks(projectId)
  const groups = STATUSES.map((status) => ({
    status,
    isShown: shown.includes(status),
    tasks: tasks.data?.filter((task) => task.status === status) ?? []
  }))
  const visibleGroups = groups.filter((group) => group.isShown && group.tasks.length > 0)

  function toggle(status: TaskStatusValue): void {
    onShownChange(
      shown.includes(status) ? shown.filter((other) => other !== status) : [...shown, status]
    )
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
      <h1 className="text-xl font-semibold tracking-tight">Tasks in {projectName}</h1>
      {tasks.error && <p className="text-sm text-destructive">{tasks.error.message}</p>}
      {tasks.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No tasks yet. Ask Claude in a chat to check this project and it will add what it finds
          here.
        </p>
      )}
      {tasks.data && tasks.data.length > 0 && (
        <>
          <div
            role="group"
            aria-label="Filter by status"
            className="flex flex-wrap gap-2 cursor-pointer"
          >
            {groups.map(({ status, isShown, tasks }) => (
              <Button
                key={status}
                variant={isShown ? 'secondary' : 'outline'}
                size="sm"
                aria-pressed={isShown}
                onClick={() => toggle(status)}
                className={isShown ? 'border-primary/50' : 'opacity-70'}
              >
                <TaskStatus status={status} />
                <span className="text-xs tabular-nums">{tasks.length}</span>
              </Button>
            ))}
          </div>
          {visibleGroups.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {shown.length === 0
                ? 'Pick a status to see its tasks.'
                : 'No tasks with the selected statuses.'}
            </p>
          )}
        </>
      )}
      {visibleGroups.map(({ status, tasks }) => (
        <section key={status} className="flex flex-col gap-2">
          <h2>
            <TaskStatus status={status} />
          </h2>
          <ul className="flex flex-col gap-2">
            {tasks.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  onClick={() => onSelect(task.id)}
                  className="flex w-full flex-col gap-1.5 rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors outline-none hover:border-primary/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium wrap-anywhere">{task.title}</span>
                    <time
                      dateTime={task.createdAt.toISOString()}
                      className="shrink-0 text-xs text-muted-foreground tabular-nums"
                    >
                      {formatAge(task.createdAt)}
                    </time>
                  </span>
                  {task.resolutionComment && (
                    <span className="line-clamp-2 text-muted-foreground wrap-anywhere">
                      {task.resolutionComment}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}

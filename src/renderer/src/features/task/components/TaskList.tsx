import { ErrorAlert } from '@renderer/components/ErrorAlert'
import { ListRow, RowList } from '@renderer/components/ListRow'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@renderer/components/ui/empty'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import type { Project, Task } from '../../../../../preload/index.d'
import { useTasks } from '../hooks/use-tasks'
import { TaskStatus } from './TaskStatus'

export type TaskStatusValue = Task['status']

// The order of the filters and of the groups below them.
const STATUSES: TaskStatusValue[] = ['open', 'fixed', 'cancelled', 'by_design']

interface TaskListProps {
  title: string
  // With null, lists the tasks of every project and names the project of each.
  projectId: number | null
  projects: Project[]
  // The statuses whose tasks are listed.
  shown: TaskStatusValue[]
  onShownChange: (shown: TaskStatusValue[]) => void
  onSelect: (task: Task) => void
}

export function TaskList({
  title,
  projectId,
  projects,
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

  return (
    <main className="min-w-0 flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {tasks.error && <ErrorAlert message={tasks.error.message} />}
        {tasks.data?.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No tasks yet</EmptyTitle>
              <EmptyDescription>
                Ask Claude in a chat to check a project and it will add what it finds here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {tasks.data && tasks.data.length > 0 && (
          <>
            <ToggleGroup
              type="multiple"
              variant="outline"
              size="sm"
              aria-label="Filter by status"
              value={shown}
              onValueChange={(values) => onShownChange(values as TaskStatusValue[])}
              className="flex-wrap"
            >
              {groups.map(({ status, isShown, tasks }) => (
                <ToggleGroupItem
                  key={status}
                  value={status}
                  className={isShown ? 'border-primary/50' : 'opacity-70'}
                >
                  <TaskStatus status={status} />
                  <span className="text-xs tabular-nums">{tasks.length}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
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
            <RowList>
              {tasks.map((task) => (
                <ListRow
                  key={task.id}
                  title={task.title}
                  projectName={
                    projectId === null
                      ? projects.find(({ id }) => id === task.projectId)?.name
                      : undefined
                  }
                  date={task.createdAt}
                  detail={task.resolutionComment}
                  onClick={() => onSelect(task)}
                />
              ))}
            </RowList>
          </section>
        ))}
      </div>
    </main>
  )
}

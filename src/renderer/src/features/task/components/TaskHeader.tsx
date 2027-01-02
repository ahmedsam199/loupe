import { ArrowLeft } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import type { Task } from '../../../../../preload/index.d'
import { CloseTaskButton } from './CloseTaskButton'
import { TaskStatus } from './TaskStatus'

interface TaskHeaderProps {
  projectName: string
  task: Task
  onBack: () => void
}

// Stays in view above a task's details and chat.
export function TaskHeader({ projectName, task, onBack }: TaskHeaderProps): React.JSX.Element {
  return (
    <header className="flex shrink-0 flex-col gap-2 border-b pb-4">
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="-ml-2.5 min-w-0 text-muted-foreground"
        >
          <ArrowLeft />
          <span className="truncate">Tasks in {projectName}</span>
        </Button>
        {task.status === 'open' && <CloseTaskButton task={task} />}
      </div>
      <h1
        title={task.title}
        className="line-clamp-3 text-xl font-semibold tracking-tight wrap-anywhere"
      >
        {task.title}
      </h1>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <TaskStatus status={task.status} />
        <span className="tabular-nums">#{task.id}</span>
        <TaskDate label="Created" date={task.createdAt} />
        {task.resolvedAt && <TaskDate label="Closed" date={task.resolvedAt} />}
      </div>
    </header>
  )
}

function TaskDate({ label, date }: { label: string; date: Date }): React.JSX.Element {
  return (
    <time dateTime={date.toISOString()} title={date.toLocaleString()}>
      {label} {date.toLocaleDateString(undefined, { dateStyle: 'medium' })}
    </time>
  )
}

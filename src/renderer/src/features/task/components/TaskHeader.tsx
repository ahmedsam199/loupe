import { ArrowLeft } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Markdown } from '@renderer/features/chat/components/Markdown'
import type { Task } from '../../../../../preload/index.d'
import { CloseTaskButton } from './CloseTaskButton'
import { TaskStatus } from './TaskStatus'

interface TaskHeaderProps {
  projectId: number
  projectName: string
  task: Task
  onBack: () => void
}

// Shown above a task's chat.
export function TaskHeader({
  projectId,
  projectName,
  task,
  onBack
}: TaskHeaderProps): React.JSX.Element {
  return (
    <header className="flex max-h-[40%] shrink-0 flex-col gap-2 overflow-y-auto border-b pb-4 text-sm">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2.5">
          <ArrowLeft />
          Tasks in {projectName}
        </Button>
        <div className="flex shrink-0 items-center gap-3">
          <TaskStatus status={task.status} />
          {task.status === 'open' && <CloseTaskButton task={task} />}
        </div>
      </div>
      <h1 className="text-base font-medium wrap-anywhere">{task.title}</h1>
      <div className="wrap-anywhere">
        <Markdown projectId={projectId} text={task.description} />
      </div>
      {task.resolutionComment && (
        <div className="wrap-anywhere">
          <h2 className="mb-1 font-medium">Resolution</h2>
          <Markdown projectId={projectId} text={task.resolutionComment} />
        </div>
      )}
    </header>
  )
}

import { useState } from 'react'
import { ErrorAlert } from '@renderer/components/ErrorAlert'
import { Button } from '@renderer/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@renderer/components/ui/dialog'
import { Textarea } from '@renderer/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import type { Resolution, Task } from '../../../../../preload/index.d'
import { useResolveTask } from '../hooks/use-tasks'
import { TaskStatus } from './TaskStatus'

const RESOLUTIONS: { status: Resolution; meaning: string }[] = [
  { status: 'fixed', meaning: 'The problem is gone.' },
  { status: 'cancelled', meaning: 'It will not be worked on, such as a false alarm.' },
  { status: 'by_design', meaning: 'It is intentional and will stay.' }
]

interface CloseTaskProps {
  task: Task
}

// Asks how and why before closing an open task.
export function CloseTaskButton({ task }: CloseTaskProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Close task
        </Button>
      </DialogTrigger>
      <DialogContent>
        <CloseTaskForm task={task} onClosed={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

// Separate, so it starts empty each time the dialog opens.
function CloseTaskForm({
  task,
  onClosed
}: CloseTaskProps & { onClosed: () => void }): React.JSX.Element {
  const resolveTask = useResolveTask()
  const [status, setStatus] = useState<Resolution>('fixed')
  const [comment, setComment] = useState('')
  const canClose = comment.trim() !== '' && !resolveTask.isPending

  function handleSubmit(event: React.FormEvent): void {
    event.preventDefault()
    if (!canClose) return
    resolveTask.mutate(
      { projectId: task.projectId, taskId: task.id, status, comment },
      { onSuccess: onClosed }
    )
  }

  return (
    <form onSubmit={handleSubmit} className="grid min-w-0 gap-4">
      <DialogHeader>
        <DialogTitle>Close task</DialogTitle>
        <DialogDescription className="wrap-anywhere">{task.title}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label="Close as"
          value={status}
          // Empty when the selected one is clicked again, which keeps it selected.
          onValueChange={(value) => {
            if (value) setStatus(value as Resolution)
          }}
          className="flex-wrap"
        >
          {RESOLUTIONS.map((resolution) => (
            <ToggleGroupItem
              key={resolution.status}
              value={resolution.status}
              className={resolution.status === status ? 'border-primary/50' : 'opacity-70'}
            >
              <TaskStatus status={resolution.status} />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="text-xs text-muted-foreground">
          {RESOLUTIONS.find((resolution) => resolution.status === status)?.meaning}
        </p>
      </div>
      <Textarea
        autoFocus
        required
        aria-label="Why the task is closed"
        placeholder="Why? Claude reads this in later checks."
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        className="max-h-60"
      />
      {resolveTask.error && <ErrorAlert message={resolveTask.error.message} />}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={!canClose}>
          Close task
        </Button>
      </DialogFooter>
    </form>
  )
}

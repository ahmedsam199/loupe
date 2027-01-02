import { Markdown } from '@renderer/features/chat/components/Markdown'
import type { Task } from '../../../../../preload/index.d'

// What a task is about and, once it is closed, why. Its chat continues below.
export function TaskDetails({ task }: { task: Task }): React.JSX.Element {
  const { projectId, description, resolutionComment } = task
  if (!resolutionComment) return <Markdown projectId={projectId} text={description} />

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-1 text-sm font-semibold">Resolution</h2>
        <Markdown projectId={projectId} text={resolutionComment} />
      </section>
      <section>
        <h2 className="mb-1 text-sm font-semibold">Description</h2>
        <Markdown projectId={projectId} text={description} />
      </section>
    </div>
  )
}

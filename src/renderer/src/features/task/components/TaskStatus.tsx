import { CircleCheck, CircleDot, CircleSlash, CircleX } from 'lucide-react'
import type { Task } from '../../../../../preload/index.d'

const statuses = {
  open: { label: 'Open', Icon: CircleDot },
  fixed: { label: 'Done', Icon: CircleCheck },
  cancelled: { label: 'Cancelled', Icon: CircleX },
  // Reviewed and kept on purpose.
  by_design: { label: 'Resolved', Icon: CircleSlash }
}

export function TaskStatus({ status }: Pick<Task, 'status'>): React.JSX.Element {
  const { label, Icon } = statuses[status]

  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Icon className="size-3.5" />
      {label}
    </span>
  )
}

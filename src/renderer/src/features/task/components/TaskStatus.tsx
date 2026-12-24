import { CircleCheck, CircleDot, CircleSlash, CircleX } from 'lucide-react'
import type { Task } from '../../../../../preload/index.d'

const statuses = {
  open: { label: 'Open', Icon: CircleDot, color: 'text-primary' },
  fixed: { label: 'Done', Icon: CircleCheck, color: 'text-status-fixed' },
  cancelled: { label: 'Cancelled', Icon: CircleX, color: 'text-muted-foreground' },
  // Reviewed and kept on purpose.
  by_design: { label: 'Resolved', Icon: CircleSlash, color: 'text-status-by-design' }
}

export function TaskStatus({ status }: Pick<Task, 'status'>): React.JSX.Element {
  const { label, Icon, color } = statuses[status]

  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Icon className={`size-3.5 ${color}`} />
      {label}
    </span>
  )
}

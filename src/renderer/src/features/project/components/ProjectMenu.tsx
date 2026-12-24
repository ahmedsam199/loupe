import { Ellipsis, ListTodo, SquarePen } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'

interface ProjectMenuProps {
  projectName: string
  className?: string
  onBrowseTasks: () => void
  onNewChat: () => void
}

export function ProjectMenu({
  projectName,
  className,
  onBrowseTasks,
  onNewChat
}: ProjectMenuProps): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          title={`Options for ${projectName}`}
          aria-label={`Options for ${projectName}`}
          className={className}
        >
          <Ellipsis className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onSelect={onBrowseTasks}>
          <ListTodo />
          Browse tasks
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onNewChat}>
          <SquarePen />
          New chat
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

import { Ellipsis, ListTodo, MessagesSquare, SquarePen } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { SidebarMenuAction } from '@renderer/components/ui/sidebar'

interface ProjectMenuProps {
  projectName: string
  onBrowseTasks: () => void
  onBrowseChats: () => void
  onNewChat: () => void
}

// Goes in a project's sidebar row.
export function ProjectMenu({
  projectName,
  onBrowseTasks,
  onBrowseChats,
  onNewChat
}: ProjectMenuProps): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuAction
          title={`Options for ${projectName}`}
          aria-label={`Options for ${projectName}`}
        >
          <Ellipsis />
        </SidebarMenuAction>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem onSelect={onBrowseTasks}>
          <ListTodo />
          Browse tasks
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onBrowseChats}>
          <MessagesSquare />
          Browse chats
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onNewChat}>
          <SquarePen />
          New chat
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

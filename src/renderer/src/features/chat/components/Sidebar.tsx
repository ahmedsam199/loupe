import { ChevronRight, Folder, FolderOpen, Plus, SquarePen } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@renderer/components/ui/button'
import { TasksLink } from '@renderer/features/task/components/TasksLink'
import type { Project } from '../../../../../preload/index.d'
import { ChatList } from './ChatList'
import { SidebarItem } from './SidebarItem'
import type { View } from '../views/Chat'

interface SidebarProps {
  projects: Project[]
  project: Project
  view: View
  error: Error | null
  isCreatingProject: boolean
  isExpanded: (projectId: number) => boolean
  onToggle: (projectId: number) => void
  onSelect: (projectId: number, view: View) => void
  onCreateProject: () => void
}

const iconButton =
  'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground dark:hover:bg-sidebar-accent'

export function Sidebar({
  projects,
  project,
  view,
  error,
  isCreatingProject,
  isExpanded,
  onToggle,
  onSelect,
  onCreateProject
}: SidebarProps): React.JSX.Element {
  const chatId = view.kind === 'chat' ? view.chatId : null

  return (
    <nav
      aria-label="Projects and chats"
      className="flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
    >
      <div className="px-2 pt-4 pb-5">
        <p className="mb-4 px-2 text-sm font-semibold tracking-tight">Promethys</p>
        <SidebarItem
          title={`New chat in ${project.name}`}
          aria-current={view.kind === 'chat' && chatId === null}
          onClick={() => onSelect(project.id, { kind: 'chat', chatId: null })}
          className="font-medium text-sidebar-foreground"
        >
          <SquarePen />
          New chat
        </SidebarItem>
      </div>

      <div className="flex items-center justify-between pr-3 pb-1 pl-4">
        <h2 className="text-xs font-medium text-muted-foreground">Projects</h2>
        <Button
          variant="ghost"
          size="icon-xs"
          title="New project"
          aria-label="New project"
          onClick={onCreateProject}
          disabled={isCreatingProject}
          className={iconButton}
        >
          <Plus className="size-3.5" />
        </Button>
      </div>
      {error && <p className="px-4 pb-2 text-xs text-destructive">{error.message}</p>}

      <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-3 [scrollbar-color:var(--input)_transparent] [scrollbar-width:thin]">
        {projects.map(({ id, name, projectDirectory }) => {
          const expanded = isExpanded(id)
          const FolderIcon = expanded ? FolderOpen : Folder

          return (
            <div key={id}>
              <div className="group/project relative">
                <SidebarItem
                  title={projectDirectory}
                  aria-expanded={expanded}
                  onClick={() => onToggle(id)}
                  className={cn('pr-9 font-medium', id === project.id && 'text-sidebar-foreground')}
                >
                  <FolderIcon />
                  <span className="truncate">{name}</span>
                  <ChevronRight
                    className={cn(
                      'size-3! text-muted-foreground transition-transform',
                      expanded && 'rotate-90'
                    )}
                  />
                </SidebarItem>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  title={`New chat in ${name}`}
                  aria-label={`New chat in ${name}`}
                  onClick={() => onSelect(id, { kind: 'chat', chatId: null })}
                  className={cn(
                    iconButton,
                    'absolute top-1 right-1 opacity-0 group-hover/project:opacity-100 focus-visible:opacity-100'
                  )}
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>
              {expanded && (
                <>
                  <TasksLink
                    projectId={id}
                    isCurrent={id === project.id && view.kind !== 'chat'}
                    onClick={() => onSelect(id, { kind: 'tasks' })}
                  />
                  <ChatList
                    projectId={id}
                    chatId={id === project.id ? chatId : null}
                    onSelect={(selected) => onSelect(id, { kind: 'chat', chatId: selected })}
                  />
                </>
              )}
            </div>
          )
        })}
      </div>
    </nav>
  )
}

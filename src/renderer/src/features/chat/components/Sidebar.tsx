import { ChevronRight, Flame, Folder, FolderOpen, Plus, SquarePen } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@renderer/components/ui/button'
import { ProjectMenu } from '@renderer/features/project/components/ProjectMenu'
import { OpenTaskCount } from '@renderer/features/task/components/OpenTaskCount'
import type { Project } from '../../../../../preload/index.d'
import { ChatList } from './ChatList'
import { SidebarItem } from './SidebarItem'
import { SidebarResizer } from './SidebarResizer'
import { useSidebarWidth } from '../hooks/use-sidebar-width'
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
  const { width, setWidth, resetWidth } = useSidebarWidth()
  const chatId = view.kind === 'chat' ? view.chatId : null

  return (
    <nav
      aria-label="Projects and chats"
      style={{ width }}
      className="relative flex max-w-1/2 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
    >
      <div className="px-2 pt-4 pb-5">
        <p className="mb-4 flex items-center gap-2 px-2 text-base font-semibold tracking-tight">
          <Flame className="size-5 fill-primary/30 text-primary" />
          Promethys
        </p>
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
              <div className="relative">
                <SidebarItem
                  title={projectDirectory}
                  aria-expanded={expanded}
                  // Tasks have no row of their own, so their project is marked instead.
                  aria-current={id === project.id && view.kind !== 'chat'}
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
                  <OpenTaskCount projectId={id} />
                </SidebarItem>
                <ProjectMenu
                  projectName={name}
                  onBrowseTasks={() => onSelect(id, { kind: 'tasks' })}
                  onNewChat={() => onSelect(id, { kind: 'chat', chatId: null })}
                  className={cn(iconButton, 'absolute top-1 right-1')}
                />
              </div>
              {expanded && (
                <ChatList
                  projectId={id}
                  chatId={id === project.id ? chatId : null}
                  onSelect={(selected) => onSelect(id, { kind: 'chat', chatId: selected })}
                />
              )}
            </div>
          )
        })}
      </div>
      <SidebarResizer width={width} onResize={setWidth} onReset={resetWidth} />
    </nav>
  )
}

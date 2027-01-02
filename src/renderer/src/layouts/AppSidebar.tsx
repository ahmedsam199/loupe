import {
  ChevronRight,
  Folder,
  FolderOpen,
  ListTodo,
  MessagesSquare,
  Plus,
  SquarePen
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { cn } from 'cn'
import { ErrorAlert } from '@renderer/components/ErrorAlert'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@renderer/components/ui/sidebar'
import { ChatList } from '@renderer/features/chat/components/ChatList'
import type { NewMessage } from '@renderer/features/chat/hooks/use-chats'
import { Spinner } from '@renderer/components/ui/spinner'
import { ProjectMenu } from '@renderer/features/project/components/ProjectMenu'
import { SettingsButton } from '@renderer/features/settings/components/SettingsButton'
import { OpenTaskCount } from '@renderer/features/task/components/OpenTaskCount'
import { UpdateButton } from '@renderer/features/update/components/UpdateButton'
import { paths } from '@renderer/lib/paths'
import type { Project } from '../../../preload/index.d'
import { Resizer } from './Resizer'
import { useWidth } from './use-width'

interface AppSidebarProps {
  projects: Project[]
  // The project in the address or, where there is none, the last one opened.
  project: Project
  error: Error | null
  // The message Claude is answering, if any.
  working: NewMessage | null
  isCreatingProject: boolean
  isExpanded: (projectId: number) => boolean
  onToggle: (projectId: number) => void
  onCreateProject: () => void
}

export function AppSidebar({
  projects,
  project,
  error,
  working,
  isCreatingProject,
  isExpanded,
  onToggle,
  onCreateProject
}: AppSidebarProps): React.JSX.Element {
  const width = useWidth({ storageKey: 'sidebar-width', min: 200, max: 480, initial: 256 })
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const open = (path: string): void => void navigate(path)

  const links = [
    {
      label: 'New chat',
      title: `New chat in ${project.name}`,
      path: paths.newChat(project.id),
      Icon: SquarePen
    },
    { label: 'All chats', path: paths.allChats, Icon: MessagesSquare },
    { label: 'All tasks', path: paths.allTasks, Icon: ListTodo }
  ]

  return (
    <Sidebar
      // Always shown; the user changes its width instead.
      collapsible="none"
      role="navigation"
      aria-label="Projects and chats"
      style={{ '--sidebar-width': `${width.width}px` } as React.CSSProperties}
      className="relative max-w-1/2 shrink-0 border-r border-sidebar-border"
    >
      <SidebarHeader className="gap-3 pt-4">
        <p className="flex items-center gap-2 px-2 text-base font-semibold tracking-tight">
          <span
            aria-hidden
            className="grid size-6 place-items-center rounded-md bg-black text-[0.6875rem] font-bold tracking-normal text-white ring-1 ring-white/20"
          >
            LP
          </span>
          Loupe
        </p>
        <SidebarMenu>
          {links.map(({ label, title, path, Icon }) => (
            <SidebarMenuItem key={label}>
              <SidebarMenuButton
                title={title}
                isActive={pathname === path}
                aria-current={pathname === path}
                onClick={() => open(path)}
                className="data-active:[&_svg]:text-primary"
              >
                <Icon />
                {label}
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Projects</SidebarGroupLabel>
          <SidebarGroupAction
            title="New project"
            aria-label="New project"
            onClick={onCreateProject}
            disabled={isCreatingProject}
          >
            <Plus />
          </SidebarGroupAction>
          {error && <ErrorAlert message={error.message} className="mb-2" />}
          <SidebarGroupContent>
            <SidebarMenu>
              {projects.map(({ id, name, projectDirectory }) => {
                const expanded = isExpanded(id)
                const workingHere = working?.projectId === id ? working : null
                const FolderIcon = expanded ? FolderOpen : Folder
                // These views have no row of their own, so their project is marked instead.
                const isActive =
                  pathname === paths.chats(id) ||
                  pathname === paths.tasks(id) ||
                  pathname.startsWith(`${paths.tasks(id)}/`)

                return (
                  <Collapsible key={id} asChild open={expanded} onOpenChange={() => onToggle(id)}>
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                          title={projectDirectory}
                          isActive={isActive}
                          aria-current={isActive}
                          className="data-active:[&_svg]:text-primary"
                        >
                          <FolderIcon />
                          <span className="truncate">{name}</span>
                          <ChevronRight
                            className={cn(
                              'size-3! text-muted-foreground transition-transform',
                              expanded && 'rotate-90'
                            )}
                          />
                          {/* Otherwise its row below shows this. */}
                          {workingHere && !expanded && (
                            <Spinner aria-label="Claude is working" className="text-primary" />
                          )}
                          <OpenTaskCount projectId={id} />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <ProjectMenu
                        projectName={name}
                        onBrowseTasks={() => open(paths.tasks(id))}
                        onBrowseChats={() => open(paths.chats(id))}
                        onNewChat={() => open(paths.newChat(id))}
                      />
                      <CollapsibleContent>
                        <ChatList projectId={id} working={workingHere} />
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <UpdateButton />
        <SettingsButton />
      </SidebarFooter>
      <Resizer label="Resize sidebar" edge="right" width={width} />
    </Sidebar>
  )
}

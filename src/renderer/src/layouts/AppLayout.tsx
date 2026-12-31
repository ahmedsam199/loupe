import { useState } from 'react'
import { Navigate, Outlet, useLocation, useMatch, useNavigate } from 'react-router'
import { cn } from 'cn'
import { ErrorAlert } from '@renderer/components/ErrorAlert'
import { Button } from '@renderer/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from '@renderer/components/ui/empty'
import { SidebarProvider } from '@renderer/components/ui/sidebar'
import { ApprovalPrompt } from '@renderer/features/approval/components/ApprovalPrompt'
import { BrowserPanel } from '@renderer/features/browser/components/BrowserPanel'
import { useBrowserPanels } from '@renderer/features/browser/hooks/use-browser'
import { useSendMessage } from '@renderer/features/chat/hooks/use-chats'
import { useCreateProject, useProjects } from '@renderer/features/project/hooks/use-projects'
import type { TaskStatusValue } from '@renderer/features/task/components/TaskList'
import { paths } from '@renderer/lib/paths'
import { AppSidebar } from './AppSidebar'
import type { LayoutContext } from './use-layout'

// The frame around every view: the sidebar, and what Claude needs the user to allow.
export function AppLayout(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const projectId = useMatch('/:section/:projectId/*')?.params.projectId

  const projects = useProjects()
  const createProject = useCreateProject()
  const send = useSendMessage()
  const working = send.isPending ? send.variables : null
  const browsers = useBrowserPanels()
  const [taskStatuses, setTaskStatuses] = useState<TaskStatusValue[]>(['open'])
  // Projects without an entry are expanded only while they are open.
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [visited, setVisited] = useState<{ key: string; projectId: number } | null>(null)

  const matched = projects.data?.find(({ id }) => String(id) === projectId)
  const project =
    matched ?? projects.data?.find(({ id }) => id === visited?.projectId) ?? projects.data?.[0]
  const error = projects.error ?? createProject.error

  function isExpanded(id: number): boolean {
    return expanded[id] ?? id === project?.id
  }

  // On every move, keep the project being left as it is and reveal the one being opened.
  if (matched && visited?.key !== location.key) {
    setVisited({ key: location.key, projectId: matched.id })
    setExpanded((current) => ({
      ...current,
      ...(visited && { [visited.projectId]: current[visited.projectId] ?? true }),
      [matched.id]: true
    }))
  }

  function handleCreateProject(): void {
    createProject.mutate(undefined, {
      onSuccess: (created) => {
        if (created) void navigate(paths.newChat(created.id))
      }
    })
  }

  if (!project) {
    return (
      <main className="flex h-screen">
        <Empty>
          {projects.isSuccess && (
            <>
              <EmptyHeader>
                <EmptyTitle>Create a project to start chatting</EmptyTitle>
                <EmptyDescription>Choose the folder you want to work in.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={handleCreateProject} disabled={createProject.isPending}>
                  New project
                </Button>
              </EmptyContent>
            </>
          )}
          {error && <ErrorAlert message={error.message} className="w-auto" />}
        </Empty>
      </main>
    )
  }

  // Views can count on the project in the address being there.
  if (projectId !== undefined && !matched) return <Navigate to="/" replace />

  // Views of every project have no browser to show.
  const isBrowserOpen = matched !== undefined && browsers.isOpen(project.id)
  const toggleBrowser = (): void => browsers.toggle(project.id)

  return (
    <SidebarProvider className="h-svh">
      <AppSidebar
        projects={projects.data ?? []}
        project={project}
        error={error}
        working={working}
        isCreatingProject={createProject.isPending}
        isExpanded={isExpanded}
        onToggle={(id) => setExpanded((current) => ({ ...current, [id]: !isExpanded(id) }))}
        onCreateProject={handleCreateProject}
      />
      <div
        className={cn(
          'flex flex-1 flex-col *:min-h-0',
          // Wide enough for the menus below the message box.
          isBrowserOpen ? 'min-w-104' : 'min-w-0'
        )}
      >
        <ApprovalPrompt />
        <Outlet
          context={
            {
              projects: projects.data ?? [],
              project,
              send,
              taskStatuses,
              setTaskStatuses,
              isBrowserOpen,
              toggleBrowser
            } satisfies LayoutContext
          }
        />
      </div>
      {isBrowserOpen && (
        <BrowserPanel
          key={project.id}
          projectId={project.id}
          isClaudeWorking={working?.projectId === project.id}
          onClose={toggleBrowser}
        />
      )}
    </SidebarProvider>
  )
}

import { useState } from 'react'
import { Conversation } from '../components/Conversation'
import { Sidebar } from '../components/Sidebar'
import { Button } from '@renderer/components/ui/button'
import { ApprovalPrompt } from '@renderer/features/approval/components/ApprovalPrompt'
import { useCreateProject, useProjects } from '@renderer/features/project/hooks/use-projects'
import { TaskHeader } from '@renderer/features/task/components/TaskHeader'
import { TaskList, type TaskStatusValue } from '@renderer/features/task/components/TaskList'
import { useTasks } from '@renderer/features/task/hooks/use-tasks'
import { useSendMessage, type SendMessage } from '../hooks/use-chats'

export type View =
  // A null chatId is a new chat that hasn't been saved yet.
  { kind: 'chat'; chatId: number | null } | { kind: 'tasks' } | { kind: 'task'; taskId: number }

interface Selection {
  projectId: number | null
  view: View
}

interface TaskChatProps {
  projectId: number
  taskId: number
  send: SendMessage
  onBack: () => void
}

function TaskChat({ projectId, taskId, send, onBack }: TaskChatProps): React.JSX.Element | null {
  const task = useTasks(projectId).data?.find(({ id }) => id === taskId)
  if (!task) return null

  return (
    <Conversation
      projectId={projectId}
      chatId={task.chatId}
      taskId={taskId}
      send={send}
      header={<TaskHeader projectId={projectId} task={task} onBack={onBack} />}
    />
  )
}

function Chat(): React.JSX.Element {
  const [selection, setSelection] = useState<Selection>({
    projectId: null,
    view: { kind: 'chat', chatId: null }
  })
  const { view } = selection
  // Projects without an entry are expanded only while they are open.
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  // Kept here so the filters survive opening a task and coming back.
  const [taskStatuses, setTaskStatuses] = useState<TaskStatusValue[]>(['open'])
  const projects = useProjects()
  const createProject = useCreateProject()
  const send = useSendMessage()

  // Until one is picked, open the newest project.
  const project = projects.data?.find(({ id }) => id === selection.projectId) ?? projects.data?.[0]
  const error = projects.error ?? createProject.error

  function isExpanded(projectId: number): boolean {
    return expanded[projectId] ?? projectId === project?.id
  }

  function select(projectId: number, view: View): void {
    // Keep the project being left as it is, and reveal the one being opened.
    setExpanded((current) => ({
      ...current,
      ...(project && { [project.id]: isExpanded(project.id) }),
      [projectId]: true
    }))
    setSelection({ projectId, view })
  }

  function handleCreateProject(): void {
    createProject.mutate(undefined, {
      onSuccess: (created) => {
        if (created) select(created.id, { kind: 'chat', chatId: null })
      }
    })
  }

  if (!project) {
    return (
      <main className="flex h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        {projects.isSuccess && (
          <>
            <h1 className="text-lg font-medium">Create a project to start chatting</h1>
            <p className="text-sm text-muted-foreground">Choose the folder you want to work in.</p>
            <Button
              variant="outline"
              onClick={handleCreateProject}
              disabled={createProject.isPending}
            >
              New project
            </Button>
          </>
        )}
        {error && <p className="text-sm text-destructive">{error.message}</p>}
      </main>
    )
  }

  return (
    <div className="flex h-screen">
      <Sidebar
        projects={projects.data ?? []}
        project={project}
        view={view}
        error={error}
        isCreatingProject={createProject.isPending}
        isExpanded={isExpanded}
        onToggle={(id) => setExpanded((current) => ({ ...current, [id]: !isExpanded(id) }))}
        onSelect={select}
        onCreateProject={handleCreateProject}
      />
      <div className="flex min-w-0 flex-1 flex-col *:min-h-0">
        <ApprovalPrompt />
        {view.kind === 'chat' && (
          <Conversation
            projectId={project.id}
            chatId={view.chatId}
            taskId={null}
            send={send}
            // Open the saved chat, unless the user has moved to another one while waiting.
            onSaved={(chatId) =>
              setSelection((current) =>
                current === selection
                  ? { projectId: project.id, view: { kind: 'chat', chatId } }
                  : current
              )
            }
          />
        )}
        {view.kind === 'tasks' && (
          <TaskList
            projectId={project.id}
            projectName={project.name}
            shown={taskStatuses}
            onShownChange={setTaskStatuses}
            onSelect={(taskId) => select(project.id, { kind: 'task', taskId })}
          />
        )}
        {view.kind === 'task' && (
          <TaskChat
            key={view.taskId}
            projectId={project.id}
            taskId={view.taskId}
            send={send}
            onBack={() => select(project.id, { kind: 'tasks' })}
          />
        )}
      </div>
    </div>
  )
}

export default Chat

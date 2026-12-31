import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from '@tanstack/react-query'
import type { Resolution, Task } from '../../../../../preload/index.d'

interface TaskResolution {
  projectId: number
  taskId: number
  status: Resolution
  // Why the task is closed. Can't be blank.
  comment: string
}

// Also covers the lists of single projects.
export const tasksKey = ['tasks']

// With null, the tasks of every project.
export function useTasks(projectId: number | null): UseQueryResult<Task[]> {
  return useQuery({
    queryKey: [...tasksKey, projectId],
    queryFn: () => window.api.listTasks(projectId)
  })
}

// Closes an open task.
export function useResolveTask(): UseMutationResult<void, Error, TaskResolution> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ projectId, taskId, status, comment }: TaskResolution) => {
      const result = await window.api.resolveTask(projectId, taskId, status, comment)
      if (!result.ok) throw new Error(result.error)
    },
    // Also after a failure, as Claude may have closed the task first.
    onSettled: () => queryClient.invalidateQueries({ queryKey: tasksKey })
  })
}

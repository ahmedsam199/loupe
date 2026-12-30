import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { Task } from '../../../../../preload/index.d'

// Also covers the lists of single projects.
export const tasksKey = ['tasks']

// With null, the tasks of every project.
export function useTasks(projectId: number | null): UseQueryResult<Task[]> {
  return useQuery({
    queryKey: [...tasksKey, projectId],
    queryFn: () => window.api.listTasks(projectId)
  })
}

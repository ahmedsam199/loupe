import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { Task } from '../../../../../preload/index.d'

export const tasksKey = (projectId: number): unknown[] => ['tasks', projectId]

export function useTasks(projectId: number): UseQueryResult<Task[]> {
  return useQuery({ queryKey: tasksKey(projectId), queryFn: () => window.api.listTasks(projectId) })
}

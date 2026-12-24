import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from '@tanstack/react-query'
import type { Project } from '../../../../../preload/index.d'

const projectsKey = ['projects']

export function useProjects(): UseQueryResult<Project[]> {
  return useQuery({ queryKey: projectsKey, queryFn: () => window.api.listProjects() })
}

// Opens the folder picker. Resolves to null if the user cancels.
export function useCreateProject(): UseMutationResult<Project | null, Error, void> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => window.api.createProject(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectsKey })
  })
}

import { useQuery, type UseQueryResult } from '@tanstack/react-query'

// Resolves to a data URL.
export function useImage(projectId: number, path: string): UseQueryResult<string> {
  return useQuery({
    queryKey: ['image', projectId, path],
    queryFn: () => window.api.readImage(projectId, path)
  })
}

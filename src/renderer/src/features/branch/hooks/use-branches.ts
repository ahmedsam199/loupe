import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from '@tanstack/react-query'
import type { Branch, BranchList } from '../../../../../preload/index.d'

const branchesKey = (projectId: number): unknown[] => ['branches', projectId]

// Null when the project isn't a git repository.
export function useBranches(projectId: number): UseQueryResult<BranchList | null> {
  return useQuery({
    queryKey: branchesKey(projectId),
    queryFn: () => window.api.listBranches(projectId),
    staleTime: 0 // branches also change outside this app
  })
}

// Downloads what is new on the remotes. Leaves the project's files alone.
export function useFetchBranches(projectId: number): UseMutationResult<void, Error, void> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const result = await window.api.fetchBranches(projectId)
      if (!result.ok) throw new Error(result.error)
    },
    // Also after a failure, as other remotes may have worked.
    onSettled: () => queryClient.invalidateQueries({ queryKey: branchesKey(projectId) })
  })
}

export function useSwitchBranch(projectId: number): UseMutationResult<void, Error, Branch> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (branch: Branch) => {
      const result = await window.api.switchBranch(projectId, branch)
      if (!result.ok) throw new Error(result.error)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: branchesKey(projectId) })
  })
}

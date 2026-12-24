import { useEffect } from 'react'
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import type { Approval } from '../../../../../preload/index.d'

const approvalsKey = ['approvals']

// What Claude is waiting for the user to allow, oldest first.
export function useApprovals(): UseQueryResult<Approval[]> {
  const queryClient = useQueryClient()

  useEffect(
    () =>
      window.api.onApprovalsChanged(
        () => void queryClient.invalidateQueries({ queryKey: approvalsKey })
      ),
    [queryClient]
  )
  return useQuery({ queryKey: approvalsKey, queryFn: () => window.api.listApprovals() })
}

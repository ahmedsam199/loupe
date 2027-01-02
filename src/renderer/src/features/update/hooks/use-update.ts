import { useEffect } from 'react'
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import type { AppUpdate } from '../../../../../preload/index.d'

const updateKey = ['update']

// The update that is ready, or null while there is none.
export function useUpdate(): UseQueryResult<AppUpdate | null> {
  const queryClient = useQueryClient()

  useEffect(
    () => window.api.onUpdateReady((update) => queryClient.setQueryData(updateKey, update)),
    [queryClient]
  )
  return useQuery({ queryKey: updateKey, queryFn: () => window.api.getUpdate() })
}

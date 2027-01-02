import { useEffect } from 'react'
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from '@tanstack/react-query'
import type { AppInfo, AppUpdate } from '../../../../../preload/index.d'

const updateKey = ['update']

export function useAppInfo(): UseQueryResult<AppInfo> {
  return useQuery({ queryKey: ['app-info'], queryFn: () => window.api.getAppInfo() })
}

// The newer version of the app, or null while none is known.
export function useUpdate(): UseQueryResult<AppUpdate | null> {
  const queryClient = useQueryClient()

  useEffect(
    () => window.api.onUpdateChanged((update) => queryClient.setQueryData(updateKey, update)),
    [queryClient]
  )
  return useQuery({ queryKey: updateKey, queryFn: () => window.api.getUpdate() })
}

// The app also checks by itself. This is for when the user asks for it.
export function useCheckForUpdates(): UseMutationResult<void, Error, void> {
  return useMutation({
    mutationFn: async () => {
      const result = await window.api.checkForUpdates()
      if (!result.ok) throw new Error(result.error)
    }
  })
}

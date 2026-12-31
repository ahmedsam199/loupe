import { useEffect, useState } from 'react'
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from '@tanstack/react-query'
import type { BrowserPage } from '../../../../../preload/index.d'

const pageKey = (projectId: number): unknown[] => ['browser-page', projectId]

// The page a project's browser is on, or null before the first one.
export function useBrowserPage(projectId: number): UseQueryResult<BrowserPage | null> {
  const queryClient = useQueryClient()

  useEffect(
    () =>
      window.api.onBrowserChanged((changedId, change) => {
        if (change.kind === 'page') queryClient.setQueryData(pageKey(changedId), change.page)
      }),
    [queryClient]
  )
  return useQuery({
    queryKey: pageKey(projectId),
    queryFn: () => window.api.getBrowserPage(projectId),
    staleTime: 0 // pages opened while this wasn't shown
  })
}

export function useOpenInBrowser(projectId: number): UseMutationResult<void, Error, string> {
  return useMutation({
    mutationFn: async (url: string) => {
      const result = await window.api.openInBrowser(projectId, url)
      if (!result.ok) throw new Error(result.error)
    }
  })
}

interface BrowserPanels {
  isOpen: (projectId: number) => boolean
  toggle: (projectId: number) => void
}

// Which projects show their browser. It appears when Claude starts to use it.
export function useBrowserPanels(): BrowserPanels {
  const [open, setOpen] = useState<Record<number, boolean>>({})

  useEffect(
    () =>
      window.api.onBrowserChanged((projectId, change) => {
        if (change.kind === 'started') setOpen((current) => ({ ...current, [projectId]: true }))
      }),
    []
  )
  return {
    isOpen: (projectId) => open[projectId] ?? false,
    toggle: (projectId) => setOpen((current) => ({ ...current, [projectId]: !current[projectId] }))
  }
}

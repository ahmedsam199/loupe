import { QueryClient } from '@tanstack/react-query'

// Data comes from the local database, not the network: it only changes when this app
// changes it, and it must keep working offline.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: 'always', staleTime: Infinity, retry: false },
    mutations: { networkMode: 'always' }
  }
})

import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from '@tanstack/react-query'
import { tasksKey } from '@renderer/features/task/hooks/use-tasks'
import type { ChatMessage, ChatSummary, ProgressItem } from '../../../../../preload/index.d'

interface NewMessage {
  projectId: number
  chatId: number | null
  // The task the chat is about, or null for an ordinary chat.
  taskId: number | null
  text: string
}

const chatsKey = (projectId: number): unknown[] => ['chats', projectId]
const progressKey = ['progress']
const messagesKey = (chatId: number | null): unknown[] => ['messages', chatId]

export function useChats(projectId: number): UseQueryResult<ChatSummary[]> {
  return useQuery({ queryKey: chatsKey(projectId), queryFn: () => window.api.listChats(projectId) })
}

export function useMessages(chatId: number | null): UseQueryResult<ChatMessage[]> {
  return useQuery({
    queryKey: messagesKey(chatId),
    queryFn: chatId === null ? skipToken : () => window.api.listMessages(chatId)
  })
}

// What Claude has done so far for the message being sent, oldest first.
export function useProgress(): ProgressItem[] {
  return (
    useQuery<ProgressItem[]>({
      queryKey: progressKey,
      queryFn: skipToken, // filled by useSendMessage
      gcTime: Infinity // kept while another chat is open
    }).data ?? []
  )
}

// The user stopped Claude, so nothing went wrong.
export class StoppedError extends Error {}

export type SendMessage = UseMutationResult<number, Error, NewMessage>

// Resolves to the chat's id, which is new when the message started a chat.
export function useSendMessage(): SendMessage {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ projectId, chatId, taskId, text }: NewMessage) => {
      queryClient.setQueryData<ProgressItem[]>(progressKey, [])
      const stopListening = window.api.onProgress((items) =>
        queryClient.setQueryData<ProgressItem[]>(progressKey, items)
      )
      const result = await window.api
        .sendMessage(projectId, chatId, text, taskId)
        .finally(stopListening)
      if (!result.ok) {
        throw result.stopped ? new StoppedError(result.error) : new Error(result.error)
      }
      return result.chatId
    },
    // Awaited, so the message stays pending until the saved copy is ready to show.
    onSuccess: (chatId, { projectId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: chatsKey(projectId) }),
        queryClient.fetchQuery({
          queryKey: messagesKey(chatId),
          queryFn: () => window.api.listMessages(chatId),
          staleTime: 0
        })
      ]),
    // Claude can change tasks from any chat, even when it then fails to reply.
    onSettled: (_chatId, _error, { projectId }) =>
      queryClient.invalidateQueries({ queryKey: tasksKey(projectId) })
  })
}

// The address of every view, as set up in router.tsx.
export const paths = {
  allTasks: '/tasks',
  tasks: (projectId: number) => `/tasks/${projectId}`,
  task: (projectId: number, taskId: number) => `/tasks/${projectId}/${taskId}`,
  allChats: '/chats',
  chats: (projectId: number) => `/chats/${projectId}`,
  chat: (projectId: number, chatId: number) => `/chats/${projectId}/${chatId}`,
  newChat: (projectId: number) => `/chats/${projectId}/new`
}

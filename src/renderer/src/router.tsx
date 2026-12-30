import { createHashRouter, Navigate } from 'react-router'
import { ChatListView } from './features/chat/views/ChatListView'
import { ChatView } from './features/chat/views/ChatView'
import { TaskListView } from './features/task/views/TaskListView'
import { TaskView } from './features/task/views/TaskView'
import { AppLayout } from './layouts/AppLayout'
import { HomeRedirect } from './layouts/HomeRedirect'

// The packaged app is opened as a file, so the address of a view has to go after a #.
export const router = createHashRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomeRedirect /> },
      { path: 'tasks', element: <TaskListView /> },
      { path: 'tasks/:projectId', element: <TaskListView /> },
      { path: 'tasks/:projectId/:taskId', element: <TaskView /> },
      { path: 'chats', element: <ChatListView /> },
      { path: 'chats/:projectId', element: <ChatListView /> },
      // A chatId of "new" is a chat that hasn't been saved yet. It shares this route so that
      // saving it, or opening another chat, keeps what is being typed.
      { path: 'chats/:projectId/:chatId', element: <ChatView /> },
      { path: '*', element: <Navigate to="/" replace /> }
    ]
  }
])

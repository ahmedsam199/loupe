import { registerApprovalsIPC } from './approvals'
import { registerBranchesIPC } from './branches'
import { registerBrowserIPC } from './browser'
import { registerChatsIPC } from './chats'
import { registerImagesIPC } from './images'
import { registerProjectsIPC } from './projects'
import { registerTasksIPC } from './tasks'
import { registerUpdatesIPC } from './updates'

// Answers everything the preload script can ask for. Call it before opening a window.
export function registerIPC(): void {
  registerProjectsIPC()
  registerBranchesIPC()
  registerBrowserIPC()
  registerTasksIPC()
  registerChatsIPC()
  registerImagesIPC()
  registerApprovalsIPC()
  registerUpdatesIPC()
}

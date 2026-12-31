import { Palette, Settings } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger
} from '@renderer/components/ui/dialog'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@renderer/components/ui/sidebar'
import { AppearanceSettings } from './AppearanceSettings'

// Goes at the bottom of the sidebar.
export function SettingsButton(): React.JSX.Element {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Dialog>
          <DialogTrigger asChild>
            <SidebarMenuButton>
              <Settings />
              Settings
            </SidebarMenuButton>
          </DialogTrigger>
          <DialogContent className="flex h-[min(42rem,calc(100%-3rem))] gap-0 overflow-hidden p-0 sm:max-w-4xl">
            {/* Not a link, since it is the only page so far. */}
            <ul
              aria-label="Settings pages"
              className="w-48 shrink-0 border-r border-sidebar-border bg-sidebar p-2 text-sidebar-foreground"
            >
              <li
                aria-current="page"
                className="flex items-center gap-2 rounded-md bg-sidebar-accent p-2 font-medium [&_svg]:size-4 [&_svg]:text-primary"
              >
                <Palette />
                Appearance
              </li>
            </ul>
            <div className="flex min-w-0 flex-1 flex-col">
              <DialogTitle className="flex h-11 shrink-0 items-center gap-2 border-b px-6 text-sm">
                <span className="text-muted-foreground">Settings</span>
                <span className="text-muted-foreground">/</span>
                Appearance
              </DialogTitle>
              <DialogDescription className="sr-only">
                Choose the color scheme and theme of the app.
              </DialogDescription>
              <div className="min-h-0 flex-1 overflow-y-auto p-6">
                <AppearanceSettings />
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

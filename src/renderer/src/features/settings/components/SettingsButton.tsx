import { Info, Palette, Settings } from 'lucide-react'
import { Tabs } from 'radix-ui'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger
} from '@renderer/components/ui/dialog'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@renderer/components/ui/sidebar'
import { useUpdate } from '@renderer/features/update/hooks/use-update'
import { AboutSettings } from './AboutSettings'
import { AppearanceSettings } from './AppearanceSettings'

const pages = [
  { name: 'Appearance', Icon: Palette, Page: AppearanceSettings },
  { name: 'About', Icon: Info, Page: AboutSettings }
]

// Leads the user to an update that waits for them on the About page.
function UpdateDot(): React.JSX.Element {
  return (
    <span
      role="img"
      aria-label="Update available"
      className="ml-auto size-2 shrink-0 rounded-full bg-primary"
    />
  )
}

// Goes at the bottom of the sidebar.
export function SettingsButton(): React.JSX.Element {
  const { data: update } = useUpdate()
  const isUpdateReady = update?.status === 'downloaded' || update?.status === 'available'

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Dialog>
          <DialogTrigger asChild>
            <SidebarMenuButton>
              <Settings />
              Settings
              {isUpdateReady && <UpdateDot />}
            </SidebarMenuButton>
          </DialogTrigger>
          <DialogContent className="h-[min(42rem,calc(100%-3rem))] gap-0 overflow-hidden p-0 sm:max-w-4xl">
            <DialogTitle className="sr-only">Settings</DialogTitle>
            <DialogDescription className="sr-only">
              Change how the app looks, read about it and update it.
            </DialogDescription>
            <Tabs.Root
              orientation="vertical"
              defaultValue={pages[0].name}
              className="flex min-h-0 min-w-0"
            >
              <Tabs.List
                aria-label="Settings pages"
                className="flex w-48 shrink-0 flex-col gap-1 border-r border-sidebar-border bg-sidebar p-2 text-sidebar-foreground"
              >
                {pages.map(({ name, Icon }) => (
                  <Tabs.Trigger
                    key={name}
                    value={name}
                    className="flex items-center gap-2 rounded-md p-2 outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=active]:bg-sidebar-accent data-[state=active]:font-medium [&_svg]:size-4 data-[state=active]:[&_svg]:text-primary"
                  >
                    <Icon />
                    {name}
                    {name === 'About' && isUpdateReady && <UpdateDot />}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
              {pages.map(({ name, Page }) => (
                <Tabs.Content
                  key={name}
                  value={name}
                  className="flex min-w-0 flex-1 flex-col outline-none data-[state=inactive]:hidden"
                >
                  <h2 className="flex h-11 shrink-0 items-center gap-2 border-b px-6 text-sm font-medium">
                    <span className="text-muted-foreground">Settings</span>
                    <span className="text-muted-foreground">/</span>
                    {name}
                  </h2>
                  <div className="min-h-0 flex-1 overflow-y-auto p-6">
                    <Page />
                  </div>
                </Tabs.Content>
              ))}
            </Tabs.Root>
          </DialogContent>
        </Dialog>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

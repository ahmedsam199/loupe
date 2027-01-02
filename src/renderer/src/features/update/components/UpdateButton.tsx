import { Download, RefreshCw } from 'lucide-react'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@renderer/components/ui/sidebar'
import { useUpdate } from '../hooks/use-update'

// Goes at the bottom of the sidebar. Shows nothing until an update is ready.
export function UpdateButton(): React.JSX.Element | null {
  const { data: update } = useUpdate()
  if (!update) return null

  const Icon = update.canInstall ? RefreshCw : Download
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          title={`Loupe ${update.version} is available`}
          onClick={() => void window.api.installUpdate()}
          className="[&_svg]:text-primary"
        >
          <Icon />
          {update.canInstall ? 'Restart to update' : 'Download update'}
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

import { Download, RefreshCw } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Spinner } from '@renderer/components/ui/spinner'
import { useAppInfo, useCheckForUpdates, useUpdate } from '../hooks/use-update'

// The app's version, with a button that checks for updates and installs one once it is ready.
export function UpdateStatus(): React.JSX.Element {
  const { data: app } = useAppInfo()
  const { data: update } = useUpdate()
  const check = useCheckForUpdates()
  const install = (): void => void window.api.installUpdate()

  function getMessage(): string {
    if (update?.status === 'downloaded') return `Loupe ${update.version} is ready to install.`
    if (update?.status === 'available') return `Loupe ${update.version} is available.`
    if (update) return `Downloading Loupe ${update.version}…`
    if (check.isPending) return 'Checking for updates…'
    // Details, such as the headers of a response, follow on other lines.
    if (check.isError) return `Could not update: ${check.error.message.split('\n')[0]}`
    if (check.isSuccess) return 'Loupe is up to date.'
    return 'Loupe looks for updates by itself every few hours.'
  }

  function renderButton(): React.JSX.Element {
    if (update?.status === 'downloaded') {
      return (
        <Button onClick={install}>
          <RefreshCw />
          Restart to update
        </Button>
      )
    }
    if (update?.status === 'available') {
      return (
        <Button onClick={install}>
          <Download />
          Download update
        </Button>
      )
    }
    const isBusy = update?.status === 'downloading' || check.isPending
    return (
      <Button variant="outline" disabled={isBusy} onClick={() => check.mutate()}>
        {isBusy ? <Spinner /> : <RefreshCw />}
        Check for updates
      </Button>
    )
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/40 p-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">Version {app?.version}</p>
        <p aria-live="polite" className="text-sm wrap-break-word text-muted-foreground">
          {getMessage()}
        </p>
      </div>
      {renderButton()}
    </div>
  )
}

import { useState } from 'react'
import { RotateCw, X } from 'lucide-react'
import { ErrorAlert } from '@renderer/components/ErrorAlert'
import { Button } from '@renderer/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@renderer/components/ui/empty'
import { Input } from '@renderer/components/ui/input'
import { Spinner } from '@renderer/components/ui/spinner'
import { Resizer } from '@renderer/layouts/Resizer'
import { useWidth } from '@renderer/layouts/use-width'
import type { BrowserPage } from '../../../../../preload/index.d'
import { useBrowserPage, useOpenInBrowser } from '../hooks/use-browser'
import { BrowserScreen } from './BrowserScreen'

interface AddressBarProps {
  projectId: number
  page: BrowserPage | null
  isDisabled: boolean
  onClose: () => void
}

function AddressBar({ projectId, page, isDisabled, onClose }: AddressBarProps): React.JSX.Element {
  const [address, setAddress] = useState(page?.url ?? '')
  const open = useOpenInBrowser(projectId)
  const error = page?.error ?? open.error?.message

  function handleSubmit(event: React.FormEvent): void {
    event.preventDefault()
    const url = address.trim()
    if (url) open.mutate(/^\w+:\/\//.test(url) ? url : `http://${url}`)
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="flex items-center gap-1">
        <Input
          aria-label="Address"
          placeholder="localhost:3000"
          spellCheck={false}
          value={address}
          disabled={isDisabled}
          onChange={(event) => setAddress(event.target.value)}
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          title="Load"
          aria-label="Load"
          disabled={isDisabled || open.isPending}
        >
          {open.isPending ? <Spinner /> : <RotateCw />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title="Close browser"
          aria-label="Close browser"
          onClick={onClose}
        >
          <X />
        </Button>
      </form>
      {error && <ErrorAlert message={error} />}
    </>
  )
}

interface BrowserPanelProps {
  projectId: number
  isClaudeWorking: boolean
  onClose: () => void
}

// The browser Claude tests a project's website in.
export function BrowserPanel({
  projectId,
  isClaudeWorking,
  onClose
}: BrowserPanelProps): React.JSX.Element {
  const width = useWidth({ storageKey: 'browser-width', min: 240, max: 1280, initial: 520 })
  const page = useBrowserPage(projectId).data ?? null

  return (
    <aside
      aria-label="Browser"
      style={{ width: width.width }}
      className="relative flex min-w-0 flex-col gap-3 border-l p-3"
    >
      <Resizer label="Resize browser" edge="left" width={width} />
      <AddressBar
        // Starts over with each page's address.
        key={page?.url}
        projectId={projectId}
        page={page}
        isDisabled={isClaudeWorking}
        onClose={onClose}
      />
      {page ? (
        <>
          <BrowserScreen projectId={projectId} isClaudeWorking={isClaudeWorking} />
          <p className="text-xs text-muted-foreground">
            {isClaudeWorking
              ? 'Claude is working. You can use this page once it is done.'
              : 'You can use this page too, such as to sign in. Claude then stays signed in.'}
          </p>
        </>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No page open</EmptyTitle>
            <EmptyDescription>
              Enter the address of your website above, or ask Claude to test it.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </aside>
  )
}

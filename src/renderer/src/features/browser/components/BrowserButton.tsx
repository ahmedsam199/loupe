import { Globe } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { useLayout } from '@renderer/layouts/use-layout'

// Shows or hides the browser of the open project.
export function BrowserButton(): React.JSX.Element {
  const { isBrowserOpen, toggleBrowser } = useLayout()

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      title={isBrowserOpen ? 'Hide browser' : 'Show browser'}
      aria-pressed={isBrowserOpen}
      onClick={toggleBrowser}
      className="text-muted-foreground aria-pressed:text-primary"
    >
      <Globe />
      Browser
    </Button>
  )
}

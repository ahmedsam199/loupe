import { MAX_WIDTH, MIN_WIDTH } from '../hooks/use-sidebar-width'

const KEY_STEP = 16

interface SidebarResizerProps {
  width: number
  onResize: (width: number) => void
  onReset: () => void
}

// The sidebar's right edge. Drag it, or focus it and use the arrow keys.
export function SidebarResizer({
  width,
  onResize,
  onReset
}: SidebarResizerProps): React.JSX.Element {
  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    // A narrow window can show the sidebar narrower than its width setting.
    const shown = event.currentTarget.parentElement?.offsetWidth ?? width
    onResize(shown + (event.key === 'ArrowRight' ? KEY_STEP : -KEY_STEP))
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-valuenow={width}
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={MAX_WIDTH}
      tabIndex={0}
      title="Drag to resize, double-click to reset"
      // Captured, so the drag continues when the pointer leaves this thin strip.
      onPointerDown={(event) => {
        if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId)
      }}
      // The sidebar starts at the window's left edge, so the pointer's position is its width.
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) onResize(event.clientX)
      }}
      onDoubleClick={onReset}
      onKeyDown={handleKeyDown}
      className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none outline-none select-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:transition-colors hover:after:bg-primary/60 focus-visible:after:bg-primary active:after:bg-primary"
    />
  )
}

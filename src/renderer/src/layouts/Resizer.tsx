import { cn } from 'cn'
import type { Width } from './use-width'

const KEY_STEP = 16

interface ResizerProps {
  label: string
  // The edge of the parent it is on.
  edge: 'left' | 'right'
  width: Width
}

// An edge of its parent. Drag it, or focus it and use the arrow keys.
export function Resizer({
  label,
  edge,
  width: { width, min, max, setWidth, resetWidth }
}: ResizerProps): React.JSX.Element {
  function handlePointerMove(event: React.PointerEvent<HTMLElement>): void {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { left, right } = event.currentTarget.parentElement!.getBoundingClientRect()
    setWidth(edge === 'right' ? event.clientX - left : right - event.clientX)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    // A narrow window can show the parent narrower than its width setting.
    const shown = event.currentTarget.parentElement?.offsetWidth ?? width
    const isWider = (event.key === 'ArrowRight') === (edge === 'right')
    setWidth(shown + (isWider ? KEY_STEP : -KEY_STEP))
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title="Drag to resize, double-click to reset"
      // Captured, so the drag continues when the pointer leaves this thin strip.
      onPointerDown={(event) => {
        if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={handlePointerMove}
      onDoubleClick={resetWidth}
      onKeyDown={handleKeyDown}
      className={cn(
        'absolute inset-y-0 z-10 w-2 cursor-col-resize touch-none outline-none select-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:transition-colors hover:after:bg-primary/60 focus-visible:after:bg-primary active:after:bg-primary',
        edge === 'right' ? '-right-1' : '-left-1'
      )}
    />
  )
}

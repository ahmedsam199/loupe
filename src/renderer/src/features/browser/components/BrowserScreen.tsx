import { useEffect, useState } from 'react'
import { MousePointer2 } from 'lucide-react'
import type { BrowserInput } from '../../../../../preload/index.d'
import { PAGE_SIZE } from '../../../../../shared/browser'

interface BrowserScreenProps {
  projectId: number
  // The user can only use the page while Claude doesn't.
  isClaudeWorking: boolean
}

// A live picture of the page in a project's browser, that can be clicked and typed in.
export function BrowserScreen({
  projectId,
  isClaudeWorking
}: BrowserScreenProps): React.JSX.Element {
  const [picture, setPicture] = useState<string | null>(null)
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const stopListening = window.api.onBrowserChanged((changedId, change) => {
      if (changedId !== projectId) return
      if (change.kind === 'picture') setPicture(change.data)
      if (change.kind === 'pointer') setPointer({ x: change.x, y: change.y })
    })
    void window.api.watchBrowser(projectId, true)
    return () => {
      stopListening()
      void window.api.watchBrowser(projectId, false)
    }
  }, [projectId])

  function send(input: BrowserInput): void {
    if (!isClaudeWorking) void window.api.sendBrowserInput(projectId, input)
  }

  // Where on the page the mouse is.
  function getPoint(event: React.MouseEvent): { x: number; y: number } {
    const { left, top, width } = event.currentTarget.getBoundingClientRect()
    const scale = PAGE_SIZE.width / width
    return { x: (event.clientX - left) * scale, y: (event.clientY - top) * scale }
  }

  function handleButton(event: React.MouseEvent, type: 'mousePressed' | 'mouseReleased'): void {
    if (event.button !== 0) return
    send({ kind: 'mouse', type, ...getPoint(event), button: 'left', clickCount: event.detail })
  }

  function handleKey(event: React.KeyboardEvent, type: 'keyDown' | 'keyUp'): void {
    const { key, code, keyCode, altKey, ctrlKey, metaKey, shiftKey } = event
    const isShortcut = (ctrlKey || metaKey) && !event.getModifierState('AltGraph')
    // Handled by onPaste.
    if (isShortcut && key.toLowerCase() === 'v') return
    event.preventDefault()
    const typed = key === 'Enter' ? '\r' : key.length === 1 && !isShortcut ? key : undefined
    send({
      kind: 'key',
      type,
      key,
      code,
      windowsVirtualKeyCode: keyCode,
      modifiers: Number(altKey) + 2 * Number(ctrlKey) + 4 * Number(metaKey) + 8 * Number(shiftKey),
      ...(type === 'keyDown' && typed && { text: typed })
    })
  }

  return (
    <div
      role="application"
      aria-label="Website"
      tabIndex={0}
      // Dragging goes on when the mouse leaves the picture.
      onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
      onMouseMove={(event) =>
        send({
          kind: 'mouse',
          type: 'mouseMoved',
          ...getPoint(event),
          button: event.buttons & 1 ? 'left' : 'none'
        })
      }
      onMouseDown={(event) => handleButton(event, 'mousePressed')}
      onMouseUp={(event) => handleButton(event, 'mouseReleased')}
      onWheel={(event) =>
        send({
          kind: 'mouse',
          type: 'mouseWheel',
          ...getPoint(event),
          deltaX: event.deltaX,
          deltaY: event.deltaY
        })
      }
      onKeyDown={(event) => handleKey(event, 'keyDown')}
      onKeyUp={(event) => handleKey(event, 'keyUp')}
      onPaste={(event) => send({ kind: 'text', text: event.clipboardData.getData('text/plain') })}
      style={{ aspectRatio: `${PAGE_SIZE.width} / ${PAGE_SIZE.height}` }}
      className="relative w-full shrink-0 overflow-hidden rounded-lg bg-muted ring-1 ring-border outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {picture && (
        <img
          src={`data:image/jpeg;base64,${picture}`}
          alt=""
          draggable={false}
          className="size-full"
        />
      )}
      {isClaudeWorking && pointer && (
        <span
          aria-hidden
          style={{
            left: `${(pointer.x / PAGE_SIZE.width) * 100}%`,
            top: `${(pointer.y / PAGE_SIZE.height) * 100}%`
          }}
          className="pointer-events-none absolute transition-all duration-200 motion-reduce:transition-none"
        >
          {/* A new key starts the ripple again. */}
          <span
            key={`${pointer.x} ${pointer.y}`}
            className="absolute -top-3 -left-3 size-6 animate-ping rounded-full bg-primary/60 [animation-iteration-count:1] [animation-fill-mode:forwards]"
          />
          <MousePointer2 className="relative size-5 fill-primary text-primary-foreground drop-shadow" />
        </span>
      )}
    </div>
  )
}

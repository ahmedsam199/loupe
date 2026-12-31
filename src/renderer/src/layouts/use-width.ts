import { useState } from 'react'

interface WidthOptions {
  // Where it is remembered between launches.
  storageKey: string
  min: number
  max: number
  initial: number
}

export interface Width {
  width: number
  min: number
  max: number
  setWidth: (width: number) => void
  resetWidth: () => void
}

// The width of a part of the window in pixels, which the user can change with a Resizer.
export function useWidth({ storageKey, min, max, initial }: WidthOptions): Width {
  const clamp = (width: number): number => Math.round(Math.min(max, Math.max(min, width)))
  const [width, setState] = useState(() =>
    clamp(Number(localStorage.getItem(storageKey)) || initial)
  )

  function setWidth(next: number): void {
    const clamped = clamp(next)
    setState(clamped)
    localStorage.setItem(storageKey, String(clamped))
  }

  return { width, min, max, setWidth, resetWidth: () => setWidth(initial) }
}

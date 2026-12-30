import { useState } from 'react'

export const MIN_WIDTH = 200
export const MAX_WIDTH = 480
const DEFAULT_WIDTH = 256
const STORAGE_KEY = 'sidebar-width'

function clamp(width: number): number {
  return Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width)))
}

interface SidebarWidth {
  width: number
  setWidth: (width: number) => void
  resetWidth: () => void
}

// The sidebar's width in pixels, remembered between launches.
export function useSidebarWidth(): SidebarWidth {
  const [width, setState] = useState(() =>
    clamp(Number(localStorage.getItem(STORAGE_KEY)) || DEFAULT_WIDTH)
  )

  function setWidth(next: number): void {
    const clamped = clamp(next)
    setState(clamped)
    localStorage.setItem(STORAGE_KEY, String(clamped))
  }

  return { width, setWidth, resetWidth: () => setWidth(DEFAULT_WIDTH) }
}

import { spawn } from 'child_process'
import { userInfo } from 'os'
import { delimiter } from 'path'

const TIMEOUT_MS = 5_000
// Shells can print other things too, such as a greeting, so the PATH goes between two marks.
const MARK = '__LOUPE_PATH__'
// Lets sh print it, because not every shell writes "$PATH" the same way.
const PRINT_PATH = `/bin/sh -c 'printf "${MARK}%s${MARK}" "$PATH"'`

// Starts the user's shell like a terminal does, which runs their settings such as .zshrc.
// Resolves to null if that doesn't work.
function readTerminalPath(): Promise<string | null> {
  return new Promise((resolve) => {
    const shell = process.env.SHELL || userInfo().shell || '/bin/sh'
    const child = spawn(shell, ['-i', '-l', '-c', PRINT_PATH], {
      detached: true, // its own group, so it can't take over a terminal the app was started from
      stdio: ['ignore', 'pipe', 'ignore']
    })

    function finish(path: string | null): void {
      clearTimeout(timer)
      child.stdout.destroy() // a program the settings started may keep it open
      resolve(path)
    }

    const timer = setTimeout(() => {
      try {
        if (child.pid !== undefined) process.kill(-child.pid, 'SIGKILL')
      } catch {
        // It has just ended by itself.
      }
      finish(null)
    }, TIMEOUT_MS)

    let output = ''
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      output += chunk
      const parts = output.split(MARK)
      if (parts.length > 2) finish(parts[1])
    })
    child.on('error', () => finish(null))
    child.on('close', () => finish(null))
  })
}

function toFolders(path: string | null | undefined): string[] {
  return (path ?? '').split(delimiter).filter(Boolean)
}

async function addTerminalPath(): Promise<void> {
  if (process.platform === 'win32') return // the same PATH everywhere

  const terminal = toFolders(await readTerminalPath().catch(() => null))
  const current = toFolders(process.env.PATH)
  // Nothing is missing when the app was started from a terminal. Its order may be on purpose.
  if (terminal.every((folder) => current.includes(folder))) return
  process.env.PATH = [...new Set([...terminal, ...current])].join(delimiter)
}

let added: Promise<void> | undefined

// On macOS and Linux, an app opened from the Dock or a menu doesn't get the PATH that the user's
// terminal has, so it can't find programs such as claude and npm. This adds it to process.env,
// once. Wait for it before starting a program.
export function loadTerminalPath(): Promise<void> {
  added ??= addTerminalPath()
  return added
}

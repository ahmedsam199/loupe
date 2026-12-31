import { execFile } from 'child_process'
import type { GitResult } from '../preload/index.d'

export function runGit(directory: string, args: string[], timeout = 30_000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      // fsmonitor is another setting that can run a program.
      ['--no-pager', '--no-optional-locks', '-c', 'core.fsmonitor=false', ...args],
      {
        cwd: directory,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        windowsHide: true,
        timeout,
        maxBuffer: 50_000_000
      },
      (error, stdout, stderr) => {
        if (error) return reject(new Error(stderr.trim() || error.message))
        // Remote addresses can contain a password or token.
        resolve(stdout.replace(/(\w+:\/\/)[^/\s@]+@/g, '$1'))
      }
    )
  })
}

// Errors thrown to the page would arrive with Electron's own text around them.
export async function toGitResult(action: Promise<void>): Promise<GitResult> {
  try {
    await action
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}

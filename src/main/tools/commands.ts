import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import * as z from 'zod'
import type { RequireApproval } from '.'
import { checkCommand, PROGRAM_NAMES } from './guardrails'
import type { ScriptRunner } from './scripts'

export function registerCommandTool(
  server: McpServer,
  directory: string,
  runner: ScriptRunner,
  requireApproval: RequireApproval
): void {
  server.registerTool(
    'run_command',
    {
      description: `Run one command in the project, such as a single test file or a type check. Guardrails refuse anything that could change, delete or publish something, then the user is asked. Programs: ${PROGRAM_NAMES.join(', ')}. For package.json scripts use run_script, and for git the git tool. Returns the output once it ends or the wait is over; read_script and stop_script work on it too.`,
      inputSchema: z.object({
        program: z.string().describe('Such as npx'),
        args: z
          .array(z.string())
          .max(50)
          .default([])
          .describe(
            'One item per argument, unquoted, such as ["vitest", "run", "src/cart.test.ts"]'
          ),
        folder: z.string().default('.').describe('Folder to run it in, from the project'),
        reason: z.string().trim().min(1).max(200).describe('Shown to the user: why you need this'),
        waitSeconds: z.number().min(0).max(45).default(30)
      })
    },
    async ({ reason, waitSeconds, ...input }) => {
      const { cwd, line } = checkCommand(directory, input)
      await requireApproval(
        'run a command',
        // On one line, so the reason can't pass for a part of the command.
        `${line}\n\nWhy: ${reason.replace(/\s+/g, ' ')}\nIn: ${cwd}`,
        'It passed the safety checks, but the code it runs can still access the internet and change files.'
      )
      const id = runner.start({ cwd, line, ignoreProgramsInFolder: true })
      return { content: [{ type: 'text', text: await runner.read(id, waitSeconds) }] }
    }
  )
}

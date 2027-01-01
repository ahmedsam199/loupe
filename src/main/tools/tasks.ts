import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import * as z from 'zod'
import { createTask, listTasks, resolveTask } from '../tasks'

export function registerTaskTools(server: McpServer, projectId: number): void {
  const reply = (value: unknown): { content: { type: 'text'; text: string }[] } => ({
    content: [{ type: 'text', text: JSON.stringify(value) }]
  })

  server.registerTool(
    'list_tasks',
    {
      description:
        "List this project's tasks, including resolved ones with the comment saying why they were resolved.",
      inputSchema: z.object({})
    },
    () => reply(listTasks(projectId))
  )
  server.registerTool(
    'create_task',
    {
      description:
        'Create an open task for one finding. Call list_tasks first to avoid duplicates.',
      inputSchema: z.object({
        title: z.string().trim().min(1).describe('The finding in one short line'),
        description: z
          .string()
          .trim()
          .min(1)
          .describe('What is wrong, where (file and line) and why it matters')
      })
    },
    ({ title, description }) => reply(createTask(projectId, title, description))
  )
  server.registerTool(
    'resolve_task',
    {
      description: 'Resolve an open task, with a comment that later checks will read.',
      inputSchema: z.object({
        id: z.number().int(),
        status: z
          .enum(['fixed', 'cancelled', 'by_design'])
          .describe(
            'fixed: the problem is gone. cancelled: it will not be worked on, such as a false alarm. by_design: it is intentional and will stay.'
          ),
        comment: z.string().trim().min(1).describe('Why the task is resolved')
      })
    },
    ({ id, status, comment }) => reply(resolveTask(projectId, id, status, comment))
  )
}

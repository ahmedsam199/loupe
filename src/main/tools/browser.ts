import type { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod'
import type { RequireApproval } from '.'
import { getPageUrl, openPage, readPage, takeScreenshot } from '../browser'
import { isLocal } from './http'
import { keepStart } from './paths'

const MAX_TEXT = 40_000

// Asks whether Claude may use the website an address belongs to.
export type RequireSite = (url: string) => Promise<void>

// Asks once per website. The answer, also a no, counts until Claude's reply ends.
export function askOncePerSite(requireApproval: RequireApproval): RequireSite {
  const answers = new Map<string, Promise<void>>()

  return (url) => {
    const { origin } = new URL(url)
    const answer =
      answers.get(origin) ??
      requireApproval(
        'use a website',
        origin,
        'Until this reply ends, Claude can open and see every page of it.'
      )
    answers.set(origin, answer)
    return answer
  }
}

export function registerBrowserTools(
  server: McpServer,
  projectId: number,
  requireSite: RequireSite
): void {
  async function describePage(): Promise<{ content: { type: 'text'; text: string }[] }> {
    const url = getPageUrl(projectId)
    // Links and redirects can lead to another website on this computer.
    await requireSite(url)
    const { title, text, errors } = await readPage(projectId)
    const page = `${title}\n${url}\n\n${keepStart(text, MAX_TEXT) || '(the page is empty)'}`
    const problems = errors.length > 0 ? `\n\nErrors:\n${errors.join('\n')}` : ''
    return { content: [{ type: 'text', text: page + problems }] }
  }

  server.registerTool(
    'open_page',
    {
      description:
        "Open a page of a website running on this computer, in a browser of its own. Returns the page's text, fields and buttons, and its errors: failed requests and what the console logged as an error.",
      inputSchema: z.object({
        url: z
          .string()
          .refine(
            isLocal,
            'Only http(s) addresses on this computer can be opened, such as localhost'
          )
          .describe('Such as http://localhost:3000/login')
      })
    },
    async ({ url }) => {
      await requireSite(url)
      await openPage(projectId, url)
      return describePage()
    }
  )
  server.registerTool(
    'read_page',
    {
      description:
        'Read the open page again, such as when it was still loading, with the errors since it was last read.',
      inputSchema: z.object({})
    },
    describePage
  )
  server.registerTool(
    'take_screenshot',
    {
      description:
        'See what the open page looks like. Use it to check the design; read_page is better for text.',
      inputSchema: z.object({})
    },
    async () => {
      await requireSite(getPageUrl(projectId))
      const image = await takeScreenshot(projectId)
      return {
        content: [{ type: 'image', data: image.toString('base64'), mimeType: 'image/jpeg' }]
      }
    }
  )
}

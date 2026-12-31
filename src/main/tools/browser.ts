import type { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod'
import type { RequireApproval } from '.'
import {
  clickElement,
  getPageUrl,
  openPage,
  readPage,
  selectOption,
  takeScreenshot,
  typeText
} from '../browser'
import { isLocal } from './http'
import { keepStart } from './paths'

const MAX_TEXT = 40_000

const target = {
  number: z.number().int().describe('Its number in the page text, such as 12 for [12]'),
  // Only for the user, who sees it while Claude works.
  element: z.string().describe('What it is, shown to the user, such as Pay now button')
}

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
        'Until this reply ends, Claude can see its pages, click and type. That can change its data.'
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
  type Reply = { content: { type: 'text'; text: string }[] }

  async function describePage(): Promise<Reply> {
    const url = getPageUrl(projectId)
    // Links and redirects can lead to another website on this computer.
    await requireSite(url)
    const { title, text, errors } = await readPage(projectId)
    const page = `${title}\n${url}\n\n${keepStart(text, MAX_TEXT) || '(the page is empty)'}`
    const problems = errors.length > 0 ? `\n\nErrors and pop-ups:\n${errors.join('\n')}` : ''
    return { content: [{ type: 'text', text: page + problems }] }
  }

  // Shows Claude what the action changed.
  async function act(action: () => Promise<void>): Promise<Reply> {
    await requireSite(getPageUrl(projectId))
    await action()
    return describePage()
  }

  server.registerTool(
    'open_page',
    {
      description:
        "Open a page of a website running on this computer, in a browser of its own. Returns the page's text, fields and buttons, each with its number, and its errors: failed requests and what the console logged as an error. Pop-ups are answered with OK and listed too.",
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
  server.registerTool(
    'click',
    {
      description:
        'Click something on the open page. Returns the page as it is half a second later; use read_page if it is still busy.',
      inputSchema: z.object(target)
    },
    ({ number }) => act(() => clickElement(projectId, number))
  )
  server.registerTool(
    'type_text',
    {
      description:
        'Type in a field of the open page, replacing what is in it. For a date, type only the digits, in the order its parts are listed, such as 12312026. Returns the page afterwards.',
      inputSchema: z.object({
        ...target,
        text: z.string().max(5000).describe('Empty to clear the field'),
        pressEnter: z.boolean().default(false).describe('Afterwards, such as to submit a form')
      })
    },
    ({ number, text, pressEnter }) => act(() => typeText(projectId, number, text, pressEnter))
  )
  server.registerTool(
    'select_option',
    {
      description:
        'Choose an option of a dropdown list (a combobox with options under it). For other kinds of lists, use click. Returns the page afterwards.',
      inputSchema: z.object({ ...target, option: z.string().describe('Exactly as listed') })
    },
    ({ number, option }) => act(() => selectOption(projectId, number, option))
  )
}

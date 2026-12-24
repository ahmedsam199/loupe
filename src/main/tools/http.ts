import * as http from 'http'
import * as https from 'https'
import type { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod'
import type { RequireApproval } from '.'
import { keepStart } from './paths'

const MAX_BODY = 20_000
const REQUEST_TIMEOUT_MS = 10_000

const requestShape = {
  url: z
    .string()
    .refine(isLocal, 'Only http(s) addresses on this computer are allowed, such as localhost'),
  method: z.enum(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
  headers: z.record(z.string(), z.string()).default({}),
  body: z.string().optional()
}
const requestSchema = z.object(requestShape)
const loadSchema = z.object({
  ...requestShape,
  connections: z.number().int().min(1).max(100).default(10).describe('Requests at the same time'),
  seconds: z.number().min(1).max(30).default(10)
})
type RequestInput = z.infer<typeof requestSchema>
type LoadInput = z.infer<typeof loadSchema>

// Load tests must never reach someone else's server.
export function isLocal(address: string): boolean {
  if (!URL.canParse(address)) return false
  const { protocol, hostname } = new URL(address)
  return (
    ['http:', 'https:'].includes(protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
  )
}

interface Reply {
  status: number
  headers: http.IncomingHttpHeaders
  body: string
}

// Redirects are not followed, since they could lead to another computer.
function send(
  { url, method, headers, body }: RequestInput,
  agent: http.Agent | undefined,
  keepBody: boolean
): Promise<Reply> {
  const client = url.toLowerCase().startsWith('https:') ? https : http

  return new Promise((resolve, reject) => {
    const request = client.request(
      url,
      // Local servers sign their own certificates.
      { method, headers, agent, rejectUnauthorized: false },
      (response) => {
        let text = ''
        response.setEncoding('utf8')
        response.on('data', (chunk: string) => {
          if (keepBody && text.length <= MAX_BODY) text += chunk
        })
        response.on('error', reject)
        response.on('end', () => {
          clearTimeout(timer)
          resolve({ status: response.statusCode ?? 0, headers: response.headers, body: text })
        })
      }
    )
    const timer = setTimeout(
      () => request.destroy(new Error('Timed out after 10 seconds')),
      REQUEST_TIMEOUT_MS
    )
    request.on('error', (error: NodeJS.ErrnoException) => {
      clearTimeout(timer)
      reject(new Error(error.code ?? error.message))
    })
    request.end(body)
  })
}

export async function sendRequest(input: RequestInput): Promise<string> {
  const started = performance.now()
  const { status, headers, body } = await send(input, undefined, true)
  const milliseconds = Math.round(performance.now() - started)
  return `${status} in ${milliseconds} ms\n${JSON.stringify(headers)}\n\n${keepStart(body, MAX_BODY)}`
}

// Each connection sends its next request as soon as the last one is answered.
export async function runLoadTest(input: LoadInput): Promise<object> {
  const { connections, seconds, url } = input
  const { Agent } = url.toLowerCase().startsWith('https:') ? https : http
  const agent = new Agent({ keepAlive: true, maxSockets: connections })
  const latencies: number[] = []
  const statuses: Record<string, number> = {}
  const errors: Record<string, number> = {}
  const started = performance.now()

  async function work(): Promise<void> {
    while (performance.now() - started < seconds * 1000) {
      const sent = performance.now()
      try {
        const { status } = await send(input, agent, false)
        latencies.push(performance.now() - sent)
        statuses[status] = (statuses[status] ?? 0) + 1
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        errors[reason] = (errors[reason] ?? 0) + 1
        // A server that is down fails at once; don't spin on it.
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
    }
  }
  await Promise.all(Array.from({ length: connections }, work))
  agent.destroy()

  const elapsed = (performance.now() - started) / 1000
  latencies.sort((a, b) => a - b)
  const percentile = (share: number): number | null => {
    const value = latencies[Math.ceil(latencies.length * share) - 1]
    return value === undefined ? null : Math.round(value * 10) / 10
  }
  return {
    connections,
    seconds: Math.round(elapsed * 10) / 10,
    answered: latencies.length,
    requestsPerSecond: Math.round(latencies.length / elapsed),
    latencyMs: {
      p50: percentile(0.5),
      p95: percentile(0.95),
      p99: percentile(0.99),
      max: percentile(1)
    },
    statuses,
    errors
  }
}

// Everything that will be sent, for the user to check.
function describe({ method, url, headers, body }: RequestInput): string {
  const lines = Object.entries(headers).map(([name, value]) => `${name}: ${value}`)
  return [`${method} ${url}`, ...lines, ...(body ? ['', body] : [])].join('\n')
}

export function registerHttpTools(server: McpServer, requireApproval: RequireApproval): void {
  server.registerTool(
    'http_request',
    {
      description:
        "Send one request to an API running on this computer and see its answer. Use anything other than GET only when the user asked for it, since it can change the project's data.",
      inputSchema: requestSchema
    },
    async (input) => {
      await requireApproval('send an API request', describe(input))
      return { content: [{ type: 'text', text: await sendRequest(input) }] }
    }
  )
  server.registerTool(
    'load_test',
    {
      description:
        'Stress test an API running on this computer: speed, latency percentiles, statuses and errors. Check it with http_request first. The same request is sent thousands of times, so use anything other than GET only when the user asked for it.',
      inputSchema: loadSchema
    },
    async (input) => {
      const { connections, seconds } = input
      await requireApproval(
        'run a load test',
        `${connections} at a time for ${seconds} seconds:\n\n${describe(input)}`
      )
      return { content: [{ type: 'text', text: JSON.stringify(await runLoadTest(input)) }] }
    }
  )
}

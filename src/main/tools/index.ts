import { randomBytes } from 'crypto'
import { createServer, type RequestListener } from 'http'
import type { AddressInfo } from 'net'
import { toNodeHandler } from '@modelcontextprotocol/node'
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { registerGitTool } from './git'
import { registerHttpTools } from './http'
import { registerScriptTools, ScriptRunner } from './scripts'
import { registerTaskTools } from './tasks'

const SERVER_NAME = 'promethys'
const TOKEN_VARIABLE = 'PROMETHYS_MCP_TOKEN'

const INSTRUCTIONS = `These tools manage this project's task list, which records findings such as bugs and risks. They also read its git history, run its package.json scripts and test APIs on this computer.
- Before reporting or creating findings, call list_tasks. Don't create a task that is already listed, and don't report again what was resolved as by_design or cancelled.
- When you check the project, create one task per finding, and resolve open tasks that you confirmed in the code are now fixed.
- Resolve a task as by_design only when the user says so or the project's own code or docs say it is intentional.
- Resolve a task as cancelled only when the user says so or you confirmed in the code that it was a false alarm or no longer applies.
- To stress test an API, start the project with run_script unless it is already running, check the endpoint with http_request, then use load_test.`

const TOOL_NAMES = [
  'list_tasks',
  'create_task',
  'resolve_task',
  'git',
  'run_script',
  'read_script',
  'stop_script',
  'http_request',
  'load_test'
]

interface ProjectInfo {
  id: number
  projectDirectory: string
}

// What Claude Code needs to use our tools on one project.
export interface ProjectTools {
  names: string[]
  mcpConfig: string
  env: Record<string, string>
  close: () => void
}

function createProjectServer(project: ProjectInfo, runner: ScriptRunner): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: '1.0.0' },
    { instructions: INSTRUCTIONS }
  )
  registerTaskTools(server, project.id)
  registerGitTool(server, project.projectDirectory)
  registerScriptTools(server, runner)
  registerHttpTools(server)
  return server
}

// One entry per running Claude. The token decides which project it can reach.
const handlers = new Map<string, RequestListener>()
let listening: Promise<number> | undefined

// Starts the local server the first time it is needed. Resolves to its port.
function listen(): Promise<number> {
  listening ??= new Promise<number>((resolve, reject) => {
    const server = createServer((request, response) => {
      const token = request.headers.authorization?.replace(/^Bearer /, '')
      const handler = token === undefined ? undefined : handlers.get(token)
      if (handler) handler(request, response)
      else response.writeHead(401).end()
    })
    server.on('error', (error) => {
      listening = undefined
      reject(error)
    })
    server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port))
  })
  return listening
}

// Call close once Claude has finished. It also stops the scripts Claude left running.
export async function openProjectTools(project: ProjectInfo): Promise<ProjectTools> {
  const port = await listen()
  const runner = new ScriptRunner(project.projectDirectory)
  const token = randomBytes(32).toString('hex')
  const handler = toNodeHandler(createMcpHandler(() => createProjectServer(project, runner)))
  handlers.set(token, (request, response) => void handler(request, response))

  return {
    names: TOOL_NAMES.map((tool) => `mcp__${SERVER_NAME}__${tool}`),
    // Claude Code fills in the token from the environment, which keeps it off the command line.
    mcpConfig: JSON.stringify({
      mcpServers: {
        [SERVER_NAME]: {
          type: 'http',
          url: `http://127.0.0.1:${port}/mcp`,
          headers: { Authorization: `Bearer \${${TOKEN_VARIABLE}}` }
        }
      }
    }),
    env: { [TOKEN_VARIABLE]: token },
    close: () => {
      handlers.delete(token)
      runner.stopAll()
    }
  }
}

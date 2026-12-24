import { Bug, FlaskConical, Gauge, ShieldCheck } from 'lucide-react'

const starters = [
  {
    Icon: Bug,
    title: 'Explain failing tests',
    prompt: 'Run the tests. If any fail, explain the cause and show the fix.'
  },
  {
    Icon: ShieldCheck,
    title: 'Find security gaps',
    prompt: 'Check this project for security gaps and create a task for each one you confirm.'
  },
  {
    Icon: FlaskConical,
    title: 'Suggest missing tests',
    prompt:
      'Which important code in this project has no tests? Suggest the most useful ones to add.'
  },
  {
    Icon: Gauge,
    title: 'Stress test an API',
    prompt: 'Start this project, find its main API endpoints and load test the most important one.'
  }
]

interface WelcomeProps {
  onPick: (prompt: string) => void
}

// Fills a new chat until its first message.
export function Welcome({ onPick }: WelcomeProps): React.JSX.Element {
  return (
    <div className="m-auto flex w-full max-w-xl flex-col gap-6 py-4">
      <h1 className="text-3xl font-semibold tracking-tight text-balance">What should we test?</h1>
      <ul className="grid gap-2 sm:grid-cols-2">
        {starters.map(({ Icon, title, prompt }) => (
          <li key={title}>
            <button
              type="button"
              title={prompt}
              onClick={() => onPick(prompt)}
              className="group flex w-full items-center gap-3 rounded-xl border bg-card/60 p-3 text-left text-sm transition-colors outline-none hover:border-primary/50 hover:bg-card focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Icon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
              {title}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

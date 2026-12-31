import { Bug, FlaskConical, Gauge, GitCompare, ShieldCheck } from 'lucide-react'
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@renderer/components/ui/item'

const starters = [
  {
    Icon: GitCompare,
    title: 'Review my changes',
    prompt:
      'Review my changes on this branch, including uncommitted and new files. Create a task for each problem you confirm.'
  },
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
      <ItemGroup className="grid gap-2 sm:grid-cols-2">
        {starters.map(({ Icon, title, prompt }) => (
          <div key={title} role="listitem" className="sm:first:col-span-2">
            <Item asChild variant="outline" className="bg-card/60 text-left hover:bg-muted">
              <button type="button" title={prompt} onClick={() => onPick(prompt)}>
                <ItemMedia variant="icon" className="text-muted-foreground">
                  <Icon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{title}</ItemTitle>
                </ItemContent>
              </button>
            </Item>
          </div>
        ))}
      </ItemGroup>
    </div>
  )
}

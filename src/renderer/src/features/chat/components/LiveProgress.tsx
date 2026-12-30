import { useEffect, useState } from 'react'
import { Check, ChevronRight, Flame, X } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import { Spinner } from '@renderer/components/ui/spinner'
import { useApprovals } from '@renderer/features/approval/hooks/use-approvals'
import type { ProgressItem } from '../../../../../preload/index.d'
import { useProgress } from '../hooks/use-chats'
import { Markdown } from './Markdown'

type ProgressStep = Extract<ProgressItem, { kind: 'step' }>
type Section =
  { kind: 'text' | 'thinking'; text: string } | { kind: 'steps'; steps: ProgressStep[] }

// Older steps are folded away, since checking a project can take hundreds.
const RECENT_STEPS = 5

const statuses = {
  running: { label: 'Running', Icon: Spinner, color: 'text-primary motion-reduce:animate-none' },
  done: { label: 'Done', Icon: Check, color: 'text-status-fixed' },
  failed: { label: 'Failed', Icon: X, color: 'text-destructive' }
}

// Puts steps that follow each other together.
function toSections(items: ProgressItem[]): Section[] {
  const sections: Section[] = []
  for (const item of items) {
    const last = sections.at(-1)
    if (item.kind !== 'step') {
      if (item.text.trim()) sections.push(item)
    } else if (last?.kind === 'steps') last.steps.push(item)
    else sections.push({ kind: 'steps', steps: [item] })
  }
  return sections
}

function StepList({ steps }: { steps: ProgressStep[] }): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-1">
      {steps.map(({ id, label, detail, status }) => {
        const { label: statusLabel, Icon, color } = statuses[status]
        return (
          <li key={id} className="flex items-center gap-2">
            <Icon role="img" aria-label={statusLabel} className={`size-3.5 shrink-0 ${color}`} />
            <span className="shrink-0">{label}</span>
            <code title={detail} className="truncate text-foreground/80">
              {detail}
            </code>
          </li>
        )
      })}
    </ul>
  )
}

function Steps({ steps }: { steps: ProgressStep[] }): React.JSX.Element {
  const older = steps.slice(0, -RECENT_STEPS)

  return (
    <div className="flex max-w-[85%] flex-col gap-1 text-xs text-muted-foreground">
      {older.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="xs" className="group -ml-2">
              <ChevronRight className="transition-transform group-data-[state=open]:rotate-90" />
              {older.length} earlier {older.length === 1 ? 'step' : 'steps'}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <StepList steps={older} />
          </CollapsibleContent>
        </Collapsible>
      )}
      <StepList steps={steps.slice(-RECENT_STEPS)} />
    </div>
  )
}

// Open, since the user asked to see it.
function Thinking({ text }: { text: string }): React.JSX.Element {
  return (
    <Collapsible defaultOpen className="max-w-[85%] text-xs text-muted-foreground">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="xs" className="group -ml-2">
          <ChevronRight className="transition-transform group-data-[state=open]:rotate-90" />
          Thinking
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="border-l-2 pl-3 wrap-anywhere whitespace-pre-wrap">
        {text.trim()}
      </CollapsibleContent>
    </Collapsible>
  )
}

function ElapsedTime({ since }: { since: number }): React.JSX.Element {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  return (
    <span className="text-xs tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  )
}

interface LiveProgressProps {
  projectId: number
  // When the message was sent, in milliseconds.
  startedAt: number
}

// What Claude has written and done so far. The saved answer takes its place.
export function LiveProgress({ projectId, startedAt }: LiveProgressProps): React.JSX.Element {
  const sections = toSections(useProgress())
  const needsAnswer = (useApprovals().data ?? []).length > 0

  return (
    // Not announced, because a screen reader would start over with every new piece of text.
    <div aria-live="off" className="flex flex-col gap-3">
      {sections.map((section, index) => {
        if (section.kind === 'steps') return <Steps key={index} steps={section.steps} />
        if (section.kind === 'thinking') return <Thinking key={index} text={section.text} />
        return (
          <div key={index} className="max-w-[85%] self-start py-1 text-sm wrap-anywhere">
            <Markdown projectId={projectId} text={section.text} />
          </div>
        )
      })}
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Flame className="size-4 origin-bottom fill-primary/30 text-primary motion-safe:animate-flicker" />
        {needsAnswer ? 'Waiting for you to allow or deny…' : 'Claude is working…'}
        <ElapsedTime since={startedAt} />
      </p>
    </div>
  )
}

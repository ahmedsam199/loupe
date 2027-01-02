import { ExternalLink } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { UpdateStatus } from '@renderer/features/update/components/UpdateStatus'
import { useAppInfo } from '@renderer/features/update/hooks/use-update'

// What the app is, and which version of it this is.
export function AboutSettings(): React.JSX.Element {
  const { data: app } = useAppInfo()
  const links = app && [
    { label: 'Release notes', url: `${app.repositoryUrl}/releases` },
    { label: 'GitHub', url: app.repositoryUrl }
  ]

  return (
    <div className="flex flex-col gap-6">
      <section className="flex items-start gap-4">
        <span
          aria-hidden
          className="grid size-14 shrink-0 place-items-center rounded-xl bg-black text-xl font-bold text-white ring-1 ring-white/20"
        >
          LP
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold">Loupe</h3>
          <p className="text-sm text-muted-foreground">
            A software testing assistant for your projects, powered by Claude. It reviews your
            changes, explains failing tests, suggests missing ones, looks for security gaps and load
            tests APIs. What it finds becomes tasks you can follow up on.
          </p>
        </div>
      </section>
      <UpdateStatus />
      <div className="flex gap-2">
        {links?.map(({ label, url }) => (
          <Button key={label} asChild variant="ghost">
            <a href={url} target="_blank" rel="noreferrer">
              {label}
              <ExternalLink />
            </a>
          </Button>
        ))}
      </div>
    </div>
  )
}

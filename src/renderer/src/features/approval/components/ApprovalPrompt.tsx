import { Button } from '@renderer/components/ui/button'
import { useApprovals } from '../hooks/use-approvals'

// Shown above every view, since Claude waits for the answer even when another chat is open.
export function ApprovalPrompt(): React.JSX.Element | null {
  const approvals = useApprovals().data ?? []
  const approval = approvals[0]
  if (!approval) return null

  // The next request takes this one's place, and a double click must not answer it unseen.
  function answer(event: React.MouseEvent, allowed: boolean): void {
    if (event.detail < 2) void window.api.answerApproval(approval.id, allowed)
  }

  return (
    <section
      role="alertdialog"
      aria-labelledby="approval-title"
      aria-describedby="approval-detail approval-warning"
      className="mx-6 mt-6 flex max-h-[45%] shrink-0 flex-col gap-3 rounded-xl border border-primary/50 bg-card p-4 text-sm"
    >
      <h2 id="approval-title" className="font-medium">
        Claude wants to {approval.action} in {approval.projectName}
      </h2>
      <pre
        id="approval-detail"
        className="min-h-0 overflow-auto rounded-md border bg-background p-3 text-xs wrap-anywhere whitespace-pre-wrap"
      >
        {approval.detail}
      </pre>
      {approval.warning && (
        <p id="approval-warning" className="text-xs text-muted-foreground">
          {approval.warning}
        </p>
      )}
      <div className="flex items-center gap-2">
        <span className="mr-auto text-xs text-muted-foreground">
          {approvals.length > 1 && `${approvals.length - 1} more waiting`}
        </span>
        <Button variant="outline" onClick={(event) => answer(event, false)}>
          Deny
        </Button>
        <Button onClick={(event) => answer(event, true)}>Allow</Button>
      </div>
    </section>
  )
}

import { Button } from '@renderer/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@renderer/components/ui/card'
import { useApprovals } from '../hooks/use-approvals'

// Shown above every view, since Claude waits for the answer even when another chat is open.
// It is not a modal dialog, so the user can look around before answering.
export function ApprovalPrompt(): React.JSX.Element | null {
  const approvals = useApprovals().data ?? []
  const approval = approvals[0]
  if (!approval) return null

  // The next request takes this one's place, and a double click must not answer it unseen.
  function answer(event: React.MouseEvent, allowed: boolean): void {
    if (event.detail < 2) void window.api.answerApproval(approval.id, allowed)
  }

  return (
    <Card
      size="sm"
      role="alertdialog"
      aria-labelledby="approval-title"
      aria-describedby="approval-detail approval-warning"
      className="mx-6 mt-6 max-h-[45%] shrink-0 ring-primary/50"
    >
      <CardHeader>
        <CardTitle id="approval-title">
          Claude wants to {approval.action} in {approval.projectName}
        </CardTitle>
        {approval.warning && (
          <CardDescription id="approval-warning" className="text-xs">
            {approval.warning}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex min-h-0 flex-col">
        <pre
          id="approval-detail"
          className="min-h-0 overflow-auto rounded-md border bg-background p-3 text-xs wrap-anywhere whitespace-pre-wrap"
        >
          {approval.detail}
        </pre>
      </CardContent>
      <CardFooter className="gap-2">
        <span className="mr-auto text-xs text-muted-foreground">
          {approvals.length > 1 && `${approvals.length - 1} more waiting`}
        </span>
        <Button variant="outline" onClick={(event) => answer(event, false)}>
          Deny
        </Button>
        <Button onClick={(event) => answer(event, true)}>Allow</Button>
      </CardFooter>
    </Card>
  )
}

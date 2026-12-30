import { CircleAlert } from 'lucide-react'
import { cn } from 'cn'
import { Alert, AlertDescription } from '@renderer/components/ui/alert'

interface ErrorAlertProps {
  message: string
  className?: string
}

export function ErrorAlert({ message, className }: ErrorAlertProps): React.JSX.Element {
  return (
    <Alert variant="destructive" className={cn('shrink-0', className)}>
      <CircleAlert />
      <AlertDescription className="wrap-anywhere whitespace-pre-wrap">{message}</AlertDescription>
    </Alert>
  )
}

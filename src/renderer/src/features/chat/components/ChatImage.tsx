import { cn } from 'cn'
import { useImage } from '../hooks/use-image'

interface ChatImageProps {
  projectId: number
  // Relative to the project, or absolute for a copy the app made.
  path: string
  alt?: string
  className?: string
}

export function ChatImage({
  projectId,
  path,
  alt,
  className
}: ChatImageProps): React.JSX.Element | null {
  const image = useImage(projectId, path)
  const name = path.split(/[\\/]/).pop()

  if (image.data) {
    return (
      <img
        src={image.data}
        alt={alt || name}
        title={path}
        className={cn('max-h-80 max-w-full rounded-md object-contain', className)}
      />
    )
  }
  // The file may have been moved or deleted since.
  return image.error ? (
    <span title={path} className="text-xs text-muted-foreground">
      Image not available: {alt || name}
    </span>
  ) : null
}

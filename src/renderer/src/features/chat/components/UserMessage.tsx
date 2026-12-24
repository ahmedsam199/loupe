import { splitImages } from '../lib/image-references'
import { ChatImage } from './ChatImage'

interface UserMessageProps {
  projectId: number
  message: string
}

export function UserMessage({ projectId, message }: UserMessageProps): React.JSX.Element {
  const { text, images } = splitImages(message)

  return (
    <div className="flex max-w-[85%] flex-col gap-2 self-end rounded-xl rounded-br-sm bg-primary/15 px-4 py-3 text-sm wrap-anywhere whitespace-pre-wrap">
      {text && <p>{text}</p>}
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((path, index) => (
            <ChatImage key={index} projectId={projectId} path={path} />
          ))}
        </div>
      )}
    </div>
  )
}

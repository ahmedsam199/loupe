import { useRef, useState } from 'react'
import { Plus, Send, Square, X } from 'lucide-react'
import { cn } from 'cn'
import { ErrorAlert } from '@renderer/components/ErrorAlert'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea
} from '@renderer/components/ui/input-group'
import { BranchPicker } from '@renderer/features/branch/components/BranchPicker'
import { BrowserButton } from '@renderer/features/browser/components/BrowserButton'
import { StoppedError, useMessages, type SendMessage } from '../hooks/use-chats'
import { useMessageOptions } from '../hooks/use-message-options'
import { joinImages, splitImages } from '../lib/image-references'
import { ChatImage } from './ChatImage'
import { LiveProgress } from './LiveProgress'
import { Markdown } from './Markdown'
import { MessageOptionsPicker } from './MessageOptionsPicker'
import { UserMessage } from './UserMessage'
import { Welcome } from './Welcome'

// An image added to the message being written. Its path only works in its own project.
interface DraftImage {
  projectId: number
  path: string
}

// False when dragging something else, such as selected text.
function hasFiles(event: React.DragEvent): boolean {
  return event.dataTransfer.types.includes('Files')
}

interface ConversationProps {
  projectId: number
  chatId: number | null
  // The task this chat is about, or null for an ordinary chat.
  taskId: number | null
  // Owned by the parent, so a message in progress survives leaving this view.
  send: SendMessage
  onSaved?: (chatId: number) => void
  header?: React.ReactNode
  // Scrolls with the messages, above the first one.
  intro?: React.ReactNode
}

export function Conversation({
  projectId,
  chatId,
  taskId,
  send,
  onSaved,
  header,
  intro
}: ConversationProps): React.JSX.Element {
  const messages = useMessages(chatId)

  // The message being sent may belong to a chat the user has since left. A task has only one
  // chat, whose id appears while its first message is being sent, so compare tasks instead.
  const sendingHere =
    send.variables?.projectId === projectId &&
    send.variables.taskId === taskId &&
    (taskId !== null || send.variables.chatId === chatId)
  const isWaiting = send.isPending && sendingHere
  const isNew = chatId === null && taskId === null && !isWaiting
  // Bring back a message that failed or was stopped while another view was open.
  const [failed] = useState(() =>
    splitImages(sendingHere && send.isError ? send.variables.text : '')
  )
  const [prompt, setPrompt] = useState(failed.text)
  const [draftImages, setDraftImages] = useState<DraftImage[]>(() =>
    failed.images.map((path) => ({ projectId, path }))
  )
  const images = draftImages.filter((image) => image.projectId === projectId)
  const error = messages.error ?? (sendingHere ? send.error : null)

  // Without messages, the intro is read from its start.
  const isIntroOnly = intro !== undefined && chatId === null && !isWaiting && !error

  const [options, changeOptions] = useMessageOptions()

  const input = useRef<HTMLTextAreaElement>(null)
  const filePicker = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)

  const canSend = !send.isPending && (prompt.trim() !== '' || images.length > 0)

  function handleSubmit(event: React.FormEvent): void {
    event.preventDefault()
    if (!canSend) return
    const text = joinImages(
      prompt,
      images.map(({ path }) => path)
    )
    setPrompt('')
    setDraftImages((current) => current.filter((image) => !images.includes(image)))
    setImageError(null)
    send.mutate(
      { projectId, chatId, taskId, text, options },
      {
        onSuccess: onSaved,
        onError: () => {
          // Keep anything typed while waiting.
          setPrompt((current) => [prompt, current].filter(Boolean).join('\n\n'))
          setDraftImages((current) => [...images, ...current])
        }
      }
    )
  }

  async function addImages(files: File[]): Promise<void> {
    setImageError(null)
    input.current?.focus()
    const results = await Promise.all(files.map((file) => window.api.addImage(projectId, file)))
    const added = results.flatMap((result) => (result.ok ? [{ projectId, path: result.path }] : []))
    const errors = results.flatMap((result) => (result.ok ? [] : [result.error]))
    setDraftImages((current) => [...current, ...added])
    if (errors.length > 0) setImageError(errors.join('\n'))
  }

  function handlePick(event: React.ChangeEvent<HTMLInputElement>): void {
    void addImages(Array.from(event.target.files ?? []))
    event.target.value = '' // so the same file can be picked again
  }

  // Office apps add a picture of copied text, where the text is what the user wants.
  function handlePaste(event: React.ClipboardEvent): void {
    const files = Array.from(event.clipboardData.files)
    if (files.length === 0 || event.clipboardData.types.includes('text/plain')) return
    event.preventDefault()
    void addImages(files)
  }

  function handleDragOver(event: React.DragEvent): void {
    if (!hasFiles(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setIsDragging(true)
  }

  // Also fires when moving onto a child, which is still inside.
  function handleDragLeave(event: React.DragEvent): void {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false)
  }

  function handleDrop(event: React.DragEvent): void {
    if (!hasFiles(event)) return
    event.preventDefault()
    setIsDragging(false)
    void addImages(Array.from(event.dataTransfer.files))
  }

  function handleStarter(text: string): void {
    setPrompt((current) => [current, text].filter(Boolean).join('\n\n'))
    input.current?.focus()
  }

  // Enter sends and Shift+Enter adds a line. While an input method is composing, Enter
  // only confirms the typed characters.
  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  return (
    <main
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn('flex min-w-0 flex-1 flex-col gap-4 p-6', isNew && 'bg-glow')}
    >
      {header}
      {/* column-reverse keeps the view scrolled to the newest message */}
      <div
        className={cn(
          'flex min-h-0 flex-1 overflow-y-auto',
          isIntroOnly ? 'flex-col' : 'flex-col-reverse'
        )}
      >
        {isNew && !error && <Welcome onPick={handleStarter} />}
        <div className={cn(intro && 'mb-auto')}>
          {intro && (
            <div className={cn('wrap-anywhere', !isIntroOnly && 'mb-6 border-b pb-6')}>
              <div className="max-w-3xl">{intro}</div>
            </div>
          )}
          <div aria-live="polite" className="flex flex-col gap-3">
            {messages.data?.map((message) =>
              message.from === 'claude' ? (
                <div key={message.id} className="max-w-[85%] self-start py-1 text-sm wrap-anywhere">
                  <Markdown projectId={projectId} text={message.text} />
                </div>
              ) : (
                <UserMessage key={message.id} projectId={projectId} message={message.text} />
              )
            )}
            {isWaiting && (
              <>
                <UserMessage projectId={projectId} message={send.variables.text} />
                <LiveProgress projectId={projectId} startedAt={send.submittedAt} />
              </>
            )}
            {error instanceof StoppedError ? (
              <p className="text-sm text-muted-foreground">{error.message}</p>
            ) : (
              error && <ErrorAlert message={error.message} />
            )}
          </div>
        </div>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {images.length > 0 && (
          <ul aria-label="Images to send" className="flex flex-wrap gap-2">
            {images.map((image, index) => (
              <li key={index} className="relative flex h-20 items-center rounded-md border p-1">
                <ChatImage projectId={projectId} path={image.path} className="max-h-full" />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-xs"
                  title="Remove image"
                  aria-label="Remove image"
                  onClick={() =>
                    setDraftImages((current) => current.filter((other) => other !== image))
                  }
                  className="absolute -top-2 -right-2 rounded-full border-border"
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {imageError && <ErrorAlert message={imageError} />}
        <Input
          ref={filePicker}
          type="file"
          accept=".png,.jpg,.jpeg,.gif,.webp"
          multiple
          onChange={handlePick}
          className="hidden"
        />
        <InputGroup className={cn(isDragging && 'border-dashed border-ring')}>
          {/* Grows with the message, then scrolls. */}
          <InputGroupTextarea
            ref={input}
            aria-label="Message to Claude"
            placeholder="Message Claude, or paste or drop images"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            className="max-h-60 text-sm"
          />
          <InputGroupAddon align="block-end" className="flex-wrap gap-1">
            <InputGroupButton
              size="icon-sm"
              title="Add images"
              aria-label="Add images"
              onClick={() => filePicker.current?.click()}
            >
              <Plus />
            </InputGroupButton>
            <MessageOptionsPicker options={options} onChange={changeOptions} />
            {isWaiting ? (
              <InputGroupButton
                variant="default"
                size="icon-sm"
                title="Stop"
                aria-label="Stop"
                // The second click of a double click on Send lands here, and must not stop it.
                onClick={(event) => {
                  if (event.detail < 2) void window.api.stopMessage()
                }}
              >
                <Square className="fill-current" />
              </InputGroupButton>
            ) : (
              <InputGroupButton
                type="submit"
                variant="default"
                size="icon-sm"
                title="Send"
                aria-label="Send"
                // Not disabled, which would fade the whole input group. handleSubmit ignores it.
                aria-disabled={!canSend}
                className="aria-disabled:cursor-default aria-disabled:opacity-50"
              >
                <Send />
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>
        <div className="flex min-w-0 items-center gap-1">
          <BranchPicker
            key={projectId}
            projectId={projectId}
            isClaudeWorking={send.isPending && send.variables.projectId === projectId}
          />
          <BrowserButton />
        </div>
      </form>
    </main>
  )
}

import { isValidElement, memo, useMemo, useState } from 'react'
import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@renderer/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@renderer/components/ui/collapsible'
import { ChatImage } from './ChatImage'

const plugins = [remarkGfm]

// Shows an SVG that Claude drew. As an image, it cannot run scripts or load anything.
function Drawing({ svg, code }: { svg: string; code: React.ReactNode }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  if (failed) return <pre>{code}</pre>

  return (
    <div className="my-4">
      <img
        src={`data:image/svg+xml,${encodeURIComponent(svg)}`}
        alt="Drawing by Claude"
        onError={() => setFailed(true)}
        className="my-0 max-h-120 max-w-full rounded-md bg-white object-contain"
      />
      <Collapsible className="mt-1">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="xs" className="text-muted-foreground">
            Show code
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <pre>{code}</pre>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}

function decodePath(url: string): string {
  try {
    return decodeURIComponent(url)
  } catch {
    return url
  }
}

function createComponents(projectId: number): Components {
  return {
    // Web links open in the browser. Others, such as paths to project files, have nowhere to go.
    a: ({ href, children }) =>
      href && /^(https?:|mailto:)/i.test(href) ? (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      ) : (
        <span title={href}>{children}</span>
      ),
    // Images on the web are linked instead of loaded, so an answer can't contact other sites.
    img: ({ src, alt }) => {
      if (typeof src !== 'string' || !src) return <span>{alt}</span>
      return /^https?:/i.test(src) ? (
        <a href={src} target="_blank" rel="noreferrer">
          {alt || src}
        </a>
      ) : (
        <ChatImage projectId={projectId} path={decodePath(src)} alt={alt} className="my-0" />
      )
    },
    pre: ({ children }) => {
      if (isValidElement<{ className?: string; children?: React.ReactNode }>(children)) {
        const { className, children: code } = children.props
        // Until Claude has finished writing a drawing, its code is shown.
        if (className === 'language-svg' && typeof code === 'string' && code.includes('</svg>')) {
          return <Drawing key={code} svg={code} code={children} />
        }
      }
      return <pre>{children}</pre>
    },
    table: ({ children }) => (
      <div className="overflow-x-auto">
        <table>{children}</table>
      </div>
    )
  }
}

// The default drops Windows paths, because C: looks like a protocol.
function transformUrl(url: string, key: string): string {
  return key === 'src' ? url : defaultUrlTransform(url)
}

interface MarkdownProps {
  projectId: number
  text: string
}

// Memoized, so typing a message doesn't parse the whole chat again.
export const Markdown = memo(function Markdown({
  projectId,
  text
}: MarkdownProps): React.JSX.Element {
  const components = useMemo(() => createComponents(projectId), [projectId])

  return (
    <div className="prose prose-sm max-w-none dark:prose-invert prose-h1:text-base prose-h2:text-base prose-h3:text-sm prose-code:before:content-none prose-code:after:content-none prose-a:text-primary prose-pre:border prose-pre:bg-background prose-pre:text-foreground [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&>:first-child]:mt-0 [&>:last-child]:mb-0">
      <ReactMarkdown remarkPlugins={plugins} components={components} urlTransform={transformUrl}>
        {text}
      </ReactMarkdown>
    </div>
  )
})

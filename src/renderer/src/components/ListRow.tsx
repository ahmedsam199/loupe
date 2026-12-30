import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@renderer/components/ui/item'
import { formatAge } from '@renderer/lib/format-age'

interface ListRowProps {
  title: string
  // Shown when the list mixes projects.
  projectName?: string
  date: Date
  // A second line, such as why a task was resolved.
  detail?: string | null
  onClick: () => void
}

// An item in a list that opens something, such as a task or a chat. Put it in a RowList.
export function ListRow({
  title,
  projectName,
  date,
  detail,
  onClick
}: ListRowProps): React.JSX.Element {
  return (
    <div role="listitem">
      <Item asChild className="text-left hover:bg-muted/50">
        <button type="button" onClick={onClick}>
          <ItemContent className="min-w-0 gap-0.5">
            <ItemTitle title={title} className="block w-full truncate font-normal">
              {title}
            </ItemTitle>
            {detail && <ItemDescription className="line-clamp-1 text-xs">{detail}</ItemDescription>}
          </ItemContent>
          <ItemActions className="gap-4 text-xs text-muted-foreground">
            {projectName && <span className="max-w-40 truncate">{projectName}</span>}
            <time dateTime={date.toISOString()} className="w-8 text-right tabular-nums">
              {formatAge(date)}
            </time>
          </ItemActions>
        </button>
      </Item>
    </div>
  )
}

export function RowList({ children }: { children: React.ReactNode }): React.JSX.Element {
  // Pulled out by the rows' padding, so their text lines up with the headings.
  return <ItemGroup className="-mx-3 w-auto gap-0 divide-y divide-border/60">{children}</ItemGroup>
}

import { cn } from 'cn'

// A full-width sidebar row. Only the row with aria-current is filled.
export function SidebarItem({
  className,
  ...props
}: React.ComponentProps<'button'>): React.JSX.Element {
  return (
    <button
      type="button"
      className={cn(
        'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[0.8125rem] text-sidebar-foreground/65 transition-colors outline-none select-none hover:bg-sidebar-accent/50 hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset aria-[current=true]:bg-sidebar-accent aria-[current=true]:text-sidebar-foreground aria-[current=true]:[&_svg]:text-primary [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.75]',
        className
      )}
      {...props}
    />
  )
}

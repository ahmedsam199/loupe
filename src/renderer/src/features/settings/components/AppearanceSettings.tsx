import { Moon, Sun, type LucideIcon } from 'lucide-react'
import { RadioGroup } from 'radix-ui'
import { cn } from 'cn'
import {
  COLOR_SCHEMES,
  THEMES,
  useAppearance,
  type ColorScheme,
  type Theme
} from '../hooks/use-appearance'

const colorSchemes = Object.keys(COLOR_SCHEMES) as ColorScheme[]
const themes = Object.keys(THEMES) as Theme[]

const cardClass =
  'group/card flex flex-col rounded-xl border bg-muted/40 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=checked]:border-primary data-[state=checked]:ring-1 data-[state=checked]:ring-primary'

interface ThemedProps {
  theme: Theme
  // With "dark", shows the theme's dark version. Otherwise its light one.
  className?: string
}

// The app in small. Its colours are those of the theme, not of the app around it.
function AppPreview({ theme, className }: ThemedProps): React.JSX.Element {
  const line = 'h-1.5 rounded-full bg-muted-foreground/35'
  return (
    <span data-theme={theme} className={cn('flex size-full bg-background', className)}>
      <span className="flex w-1/5 flex-col gap-1.5 border-r bg-sidebar p-1.5">
        <span className="h-2 rounded-full border bg-background" />
        <span className="h-2 rounded-full bg-sidebar-accent" />
        <span className="h-2 rounded-full bg-sidebar-accent/50" />
      </span>
      <span className="flex flex-1 flex-col justify-between p-2">
        <span className="flex gap-2">
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="h-2.5 w-1/2 self-end rounded-full bg-secondary" />
            <span className={cn(line, 'w-5/6')} />
            <span className={cn(line, 'w-3/5')} />
          </span>
          <span className="flex w-1/4 flex-col gap-2 rounded-md border bg-card p-1.5">
            {['bg-status-fixed', 'bg-destructive', 'bg-status-by-design'].map((color) => (
              <span key={color} className="flex items-center gap-1">
                <span className={cn('size-1 rounded-full', color)} />
                <span className="h-1 flex-1 rounded-full bg-muted-foreground/35" />
              </span>
            ))}
          </span>
        </span>
        <span className="flex items-center justify-between rounded-md border bg-card p-1">
          <span className={cn(line, 'w-1/3')} />
          <span className="size-2.5 rounded-full bg-primary" />
        </span>
      </span>
    </span>
  )
}

// One version of a theme, with a badge and a ring while the theme is in use.
function ThemeOrb({
  theme,
  className,
  Icon
}: ThemedProps & { Icon: LucideIcon }): React.JSX.Element {
  return (
    <span className="relative rounded-full p-1 group-data-[state=checked]/card:ring-2 group-data-[state=checked]/card:ring-primary">
      <span
        data-theme={theme}
        className={cn('block size-14 rounded-full border bg-orb', className)}
      />
      <RadioGroup.Indicator className="absolute right-0 bottom-0 rounded-full bg-popover p-1">
        <Icon className="size-3" />
      </RadioGroup.Indicator>
    </span>
  )
}

// Changes the app right away, so the choices can be compared.
export function AppearanceSettings(): React.JSX.Element {
  const [{ colorScheme, theme }, change] = useAppearance()

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h3 id="color-scheme" className="text-base font-semibold">
          Color scheme
        </h3>
        <RadioGroup.Root
          aria-labelledby="color-scheme"
          value={colorScheme}
          onValueChange={(value) => change({ colorScheme: value as ColorScheme })}
          className="grid grid-cols-3 gap-3"
        >
          {colorSchemes.map((id) => (
            <RadioGroup.Item key={id} value={id} className={cn(cardClass, 'gap-2 p-2')}>
              <span
                aria-hidden
                className="relative block aspect-8/5 w-full overflow-hidden rounded-lg border"
              >
                <AppPreview theme={theme} className={id === 'dark' ? 'dark' : undefined} />
                {/* Its right half covers the light version. */}
                {id === 'system' && (
                  <AppPreview
                    theme={theme}
                    className="dark absolute inset-0 [clip-path:inset(0_0_0_50%)]"
                  />
                )}
              </span>
              <span className="w-full pb-0.5 text-center text-sm font-medium">
                {COLOR_SCHEMES[id]}
              </span>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </section>
      <section className="flex flex-col gap-3">
        <h3 id="themes" className="text-base font-semibold">
          Themes
        </h3>
        <RadioGroup.Root
          aria-labelledby="themes"
          value={theme}
          onValueChange={(value) => change({ theme: value as Theme })}
          className="grid grid-cols-2 gap-3"
        >
          {themes.map((id) => (
            <RadioGroup.Item key={id} value={id} className={cn(cardClass, 'gap-3 p-4')}>
              <span aria-hidden className="flex w-full justify-center gap-6">
                <ThemeOrb theme={id} Icon={Sun} />
                <ThemeOrb theme={id} Icon={Moon} className="dark" />
              </span>
              <span className="text-sm font-medium">{THEMES[id]}</span>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </section>
    </div>
  )
}

import { Check, ChevronDown } from 'lucide-react'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut
} from '@renderer/components/ui/command'
import { InputGroupButton } from '@renderer/components/ui/input-group'
import { Kbd } from '@renderer/components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '@renderer/components/ui/popover'
import { Switch } from '@renderer/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import {
  EFFORTS,
  MODELS,
  type Effort,
  type MessageOptions,
  type Model
} from '../../../../../shared/message-options'

const models = Object.keys(MODELS) as Model[]
const efforts = Object.keys(EFFORTS) as Effort[]

interface MessageOptionsPickerProps {
  options: MessageOptions
  onChange: (change: Partial<MessageOptions>) => void
}

// One button for how Claude answers. It stays open after a choice, so both can be changed.
export function MessageOptionsPicker({
  options,
  onChange
}: MessageOptionsPickerProps): React.JSX.Element {
  // Ctrl+1 is the first model. Only while this is open.
  function handleKeyDown(event: React.KeyboardEvent): void {
    const model = event.ctrlKey || event.metaKey ? models[Number(event.key) - 1] : undefined
    if (!model) return
    event.preventDefault()
    onChange({ model })
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <InputGroupButton
          size="sm"
          title="Model and reasoning"
          className="ml-auto text-muted-foreground"
        >
          <span className="text-foreground">{MODELS[options.model]}</span>
          {EFFORTS[options.effort]}
          <ChevronDown className="size-3.5" />
        </InputGroupButton>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        aria-label="Model and reasoning"
        onKeyDown={handleKeyDown}
        className="w-120 max-w-(--radix-popover-content-available-width) gap-0 p-0"
      >
        <div className="flex">
          <Command
            // Starts on the model in use.
            defaultValue={MODELS[options.model]}
            className="min-w-0 flex-1 bg-transparent"
          >
            <CommandInput placeholder="Search models…" />
            <CommandList>
              <CommandEmpty>No model found.</CommandEmpty>
              <CommandGroup>
                {models.map((model, index) => (
                  <CommandItem
                    key={model}
                    value={MODELS[model]}
                    onSelect={() => onChange({ model })}
                  >
                    Claude {MODELS[model]}
                    {model === options.model && <Check aria-label="Selected" />}
                    <CommandShortcut className="tracking-normal">
                      <Kbd>Ctrl+{index + 1}</Kbd>
                    </CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
          <div className="flex w-40 shrink-0 flex-col gap-2 border-l p-2">
            <h3 id="reasoning" className="px-2 pt-1.5 text-xs font-medium text-muted-foreground">
              Reasoning
            </h3>
            <ToggleGroup
              type="single"
              orientation="vertical"
              spacing={0.5}
              aria-labelledby="reasoning"
              value={options.effort}
              // Empty when the chosen one is clicked again, which keeps it.
              onValueChange={(effort) => effort && onChange({ effort: effort as Effort })}
              className="w-full"
            >
              {efforts.map((effort) => (
                <ToggleGroupItem
                  key={effort}
                  value={effort}
                  className="w-full justify-between px-2 font-normal"
                >
                  {EFFORTS[effort]}
                  {effort === options.effort && <Check />}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
        <label className="flex items-center justify-between gap-3 border-t px-4 py-2.5">
          <span>
            Show thinking
            <span className="block text-xs text-muted-foreground">
              A summary of what Claude thinks while it works
            </span>
          </span>
          <Switch
            checked={options.showThinking}
            onCheckedChange={(showThinking) => onChange({ showThinking })}
          />
        </label>
      </PopoverContent>
    </Popover>
  )
}

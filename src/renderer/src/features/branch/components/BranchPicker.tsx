import { useState } from 'react'
import { Check, ChevronDown, GitBranch, RefreshCw } from 'lucide-react'
import { ErrorAlert } from '@renderer/components/ErrorAlert'
import { Button } from '@renderer/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut
} from '@renderer/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@renderer/components/ui/popover'
import { Spinner } from '@renderer/components/ui/spinner'
import type { Branch } from '../../../../../preload/index.d'
import { useBranches, useFetchBranches, useSwitchBranch } from '../hooks/use-branches'

interface BranchPickerProps {
  projectId: number
  // While Claude works in this project, its files must not change underneath it.
  isClaudeWorking: boolean
}

// Shows the project's branch, and nothing when the project isn't a git repository.
export function BranchPicker({
  projectId,
  isClaudeWorking
}: BranchPickerProps): React.JSX.Element | null {
  const { data, refetch } = useBranches(projectId)
  const fetchBranches = useFetchBranches(projectId)
  const switchBranch = useSwitchBranch(projectId)
  const [open, setOpen] = useState(false)

  if (!data) return null
  const { current, branches } = data
  const error = switchBranch.error ?? fetchBranches.error
  const isBusy = fetchBranches.isPending || switchBranch.isPending

  function handleOpenChange(open: boolean): void {
    setOpen(open)
    if (!open) return
    void refetch()
    // Forget old errors, but keep following anything still running.
    if (!isBusy) {
      fetchBranches.reset()
      switchBranch.reset()
    }
  }

  function handleFetch(): void {
    switchBranch.reset()
    fetchBranches.mutate()
  }

  function handleSelect(branch: Branch): void {
    if (branch.remote === null && branch.name === current) return setOpen(false)
    fetchBranches.reset()
    switchBranch.mutate(branch, { onSuccess: () => setOpen(false) })
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          title="Switch branch"
          className="max-w-full self-start text-muted-foreground"
        >
          {switchBranch.isPending ? <Spinner /> : <GitBranch />}
          <span className="truncate">{current ?? 'No branch'}</span>
          <ChevronDown className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        aria-label="Branches"
        className="w-96 max-w-(--radix-popover-content-available-width) gap-0 p-0"
      >
        <Command defaultValue={current ?? undefined} className="bg-transparent">
          <CommandInput placeholder="Search branches…" />
          <CommandList>
            <CommandEmpty>No branch found.</CommandEmpty>
            <CommandGroup>
              {branches.map((branch) => {
                const { name, remote } = branch
                const value = remote === null ? name : `${remote}/${name}`
                return (
                  <CommandItem
                    key={`${remote ?? ''}:${name}`}
                    value={value}
                    title={value}
                    disabled={isBusy || isClaudeWorking}
                    onSelect={() => handleSelect(branch)}
                  >
                    <span className="truncate">{name}</span>
                    {remote === null && name === current && <Check aria-label="Current branch" />}
                    <CommandShortcut className="shrink-0 tracking-normal">{remote}</CommandShortcut>
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </Command>
        {error && (
          <div className="max-h-40 overflow-y-auto p-2">
            <ErrorAlert message={error.message} />
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-t p-2">
          <span className="px-2 text-xs text-muted-foreground">
            {isClaudeWorking && 'You can switch once Claude is done.'}
          </span>
          <Button type="button" variant="ghost" size="sm" disabled={isBusy} onClick={handleFetch}>
            {fetchBranches.isPending ? <Spinner /> : <RefreshCw />}
            {fetchBranches.isPending ? 'Fetching…' : 'Fetch'}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

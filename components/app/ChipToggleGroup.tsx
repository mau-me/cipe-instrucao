'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ChipToggleGroupProps<T extends string> {
  options: readonly { value: T; label: string }[]
  value: T[]
  onChange: (value: T[]) => void
  label: string
}

export function ChipToggleGroup<T extends string>({ options, value, onChange, label }: ChipToggleGroupProps<T>) {
  const toggle = (option: T) =>
    onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option])

  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = value.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(option.value)}
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-input bg-card text-foreground hover:bg-muted'
            )}
          >
            {active && <Check className="h-4 w-4" />}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

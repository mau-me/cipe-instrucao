'use client'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface FieldSelectProps {
  id?: string
  value: string
  onValueChange: (value: string) => void
  options: readonly { value: string; label: string }[]
  emptyLabel?: string
  className?: string
}

export function FieldSelect({ id, value, onValueChange, options, emptyLabel, className }: FieldSelectProps) {
  const items = emptyLabel ? [{ value: '', label: emptyLabel }, ...options] : [...options]
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => onValueChange(typeof next === 'string' ? next : '')}
    >
      <SelectTrigger id={id} className={className ?? 'w-full'}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value || 'vazio'} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

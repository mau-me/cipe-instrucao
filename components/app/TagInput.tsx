'use client'

import { useState, type KeyboardEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

interface TagInputProps {
  id: string
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  suggestions?: string[]
}

export function TagInput({ id, value, onChange, placeholder, suggestions = [] }: TagInputProps) {
  const [draft, setDraft] = useState('')
  const listId = `${id}-sugestoes`

  const add = () => {
    const item = draft.trim()
    if (!item) return
    if (!value.some((current) => current.toLowerCase() === item.toLowerCase())) onChange([...value, item])
    setDraft('')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      add()
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          id={id}
          list={listId}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
        />
        <Button type="button" variant="outline" size="icon" onClick={add} aria-label="Adicionar">
          <Plus className="h-5 w-5" />
        </Button>
        <datalist id={listId}>
          {suggestions.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((item) => (
            <li
              key={item}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border bg-secondary pl-3 pr-1 text-sm"
            >
              {item}
              <button
                type="button"
                onClick={() => onChange(value.filter((current) => current !== item))}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Remover ${item}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (isNaN(date.getTime())) return '—'
  return format(date, 'dd/MM/yyyy', { locale: ptBR })
}

export function formatMesAno(value: Date | string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (isNaN(date.getTime())) return '—'
  return date.toISOString().slice(0, 7).split('-').reverse().join('/')
}

export function toMonthInput(value: Date | string | null | undefined): string {
  return toDateInput(value).slice(0, 7)
}

export function toDateInput(value: Date | string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

export function optionLabel<T extends string>(
  options: readonly { value: T; label: string }[],
  value: string | null | undefined
): string {
  if (!value) return '—'
  return options.find((option) => option.value === value)?.label ?? value
}

export function nomeExibicao(policial: { nomeGuerra?: string; nomeCompleto?: string }): string {
  return policial.nomeGuerra || policial.nomeCompleto || ''
}

export function initials(nome: string | undefined): string {
  return (nome ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

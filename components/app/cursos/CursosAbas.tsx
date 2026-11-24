import Link from 'next/link'
import { cn } from '@/lib/utils'

const ABAS = [
  { href: '/cursos', label: 'Cursos da CIPE', chave: 'cipe' },
  { href: '/cursos/interesse', label: 'Cursos de interesse', chave: 'interesse' },
] as const

export function CursosAbas({ ativa }: { ativa: (typeof ABAS)[number]['chave'] }) {
  return (
    <nav aria-label="Seções de cursos" className="flex gap-1 rounded-xl border bg-card p-1">
      {ABAS.map((aba) => (
        <Link
          key={aba.chave}
          href={aba.href}
          aria-current={aba.chave === ativa ? 'page' : undefined}
          className={cn(
            'flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors',
            aba.chave === ativa ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
        >
          {aba.label}
        </Link>
      ))}
    </nav>
  )
}

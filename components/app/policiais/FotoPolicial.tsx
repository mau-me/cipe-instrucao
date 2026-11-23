import { cn } from '@/lib/utils'
import { initials } from '@/lib/format'

interface FotoPolicialProps {
  fotoId?: string
  src?: string
  nome: string
  className?: string
}

export function FotoPolicial({ fotoId, src, nome, className }: FotoPolicialProps) {
  const url = src ?? (fotoId ? `/api/arquivos/${fotoId}` : undefined)
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-secondary font-heading font-bold text-muted-foreground',
        className
      )}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Foto de ${nome}`} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden>{initials(nome)}</span>
      )}
    </div>
  )
}

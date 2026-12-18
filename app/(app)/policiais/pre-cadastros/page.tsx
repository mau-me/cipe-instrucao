import Link from 'next/link'
import { ArrowLeft, ChevronRight, Inbox } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/app/PageHeader'
import { EmptyState } from '@/components/app/EmptyState'
import { FotoPolicial } from '@/components/app/policiais/FotoPolicial'
import { listPreCadastrosAction } from '@/actions/pre-cadastro-actions'
import { formatDate } from '@/lib/format'

export default async function PreCadastrosPage() {
  const preCadastros = await listPreCadastrosAction()
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <Link
        href="/policiais"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Policiais
      </Link>
      <PageHeader
        title="Pré-cadastros"
        description="Fichas enviadas pelos policiais pelo link de cadastro. Revise e aprove para completar ou atualizar a ficha."
      />
      {preCadastros.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Nenhum pré-cadastro pendente"
          description="Quando um policial enviar a ficha pelo link de cadastro, ela aparece aqui para revisão."
        />
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {preCadastros.map((item) => (
              <li key={item._id}>
                <Link
                  href={`/policiais/pre-cadastros/${item._id}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-3 outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
                >
                  <FotoPolicial fotoId={item.fotoId} nome={item.nomeGuerra} className="size-12 text-base" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      <span className="text-sm font-semibold text-muted-foreground">{item.patente}</span>{' '}
                      <span className="prefixo text-lg">{item.nomeGuerra}</span>
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      Matrícula {item.matricula} · enviado em {formatDate(item.createdAt)}
                    </p>
                    {(item.atualizacao || item.sugeridos > 0) && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {item.atualizacao && <Badge>Atualização</Badge>}
                        {item.sugeridos > 0 && (
                          <Badge variant="outline" className="border-brand/60 text-brand">
                            {item.sugeridos === 1 ? '1 curso sugerido' : `${item.sugeridos} cursos sugeridos`}
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

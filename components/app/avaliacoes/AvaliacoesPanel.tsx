'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { TafBadge } from '@/components/app/policiais/StatusBadges'
import { AvaliacaoDialog } from './AvaliacaoDialog'
import { formatarIndice } from './indices'
import { deleteAvaliacaoAction, type AvaliacaoPlain } from '@/actions/avaliacao-actions'
import { RESULTADO_TAF_OPTIONS, TIPO_AVALIACAO_OPTIONS, type TafIndice } from '@/lib/domain'
import { formatDate, optionLabel } from '@/lib/format'
import type { TafStatus } from '@/lib/taf'

function ResultadoBadge({ resultado }: { resultado: AvaliacaoPlain['resultado'] }) {
  const variant = resultado === 'apto' ? 'secondary' : resultado === 'inapto' ? 'warning' : 'outline'
  return <Badge variant={variant}>{optionLabel(RESULTADO_TAF_OPTIONS, resultado)}</Badge>
}

function Indices({ avaliacao, indices }: { avaliacao: AvaliacaoPlain; indices: TafIndice[] }) {
  const porChave = new Map(indices.map((indice) => [indice.chave, indice]))
  const itens = Object.entries(avaliacao.indices).sort(
    ([a], [b]) => (porChave.get(a)?.ordem ?? 99) - (porChave.get(b)?.ordem ?? 99)
  )
  if (itens.length === 0) return null
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
      {itens.map(([chave, valor]) => {
        const indice = porChave.get(chave)
        return (
          <div key={chave} className="space-y-0.5">
            <dt className="text-xs font-medium text-muted-foreground">{indice?.rotulo ?? chave}</dt>
            <dd className="font-heading text-lg font-semibold tabular-nums">{formatarIndice(valor, indice?.unidade ?? '')}</dd>
          </div>
        )
      })}
    </dl>
  )
}

function Detalhes({ avaliacao }: { avaliacao: AvaliacaoPlain }) {
  const partes = [
    optionLabel(TIPO_AVALIACAO_OPTIONS, avaliacao.tipo),
    avaliacao.conceito ? `Conceito ${avaliacao.conceito}` : null,
    avaliacao.avaliador ? `Avaliador: ${avaliacao.avaliador}` : null,
  ].filter(Boolean)
  return <p className="text-sm text-muted-foreground">{partes.join(' · ')}</p>
}

interface AvaliacoesPanelProps {
  policialId: string
  nomeGuerra: string
  avaliacoes: AvaliacaoPlain[]
  indices: TafIndice[]
  taf: TafStatus
  validadeMeses: number
}

export function AvaliacoesPanel({ policialId, nomeGuerra, avaliacoes, indices, taf, validadeMeses }: AvaliacoesPanelProps) {
  const router = useRouter()
  const [dialog, setDialog] = useState<{ open: boolean; avaliacao?: AvaliacaoPlain }>({ open: false })
  const [excluir, setExcluir] = useState<AvaliacaoPlain | null>(null)
  const [pending, startTransition] = useTransition()
  const [ultima, ...anteriores] = avaliacoes

  const handleExcluir = () => {
    if (!excluir) return
    const alvo = excluir
    startTransition(async () => {
      const res = await deleteAvaliacaoAction(alvo._id)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success('Avaliação excluída')
      setExcluir(null)
      router.refresh()
    })
  }

  const acoes = (avaliacao: AvaliacaoPlain) => (
    <div className="flex shrink-0 gap-1">
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={`Editar avaliação de ${formatDate(avaliacao.data)}`}
        onClick={() => setDialog({ open: true, avaliacao })}
      >
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={`Excluir avaliação de ${formatDate(avaliacao.data)}`}
        onClick={() => setExcluir(avaliacao)}
      >
        <Trash2 className="h-4 w-4 text-destructive" />
      </Button>
    </div>
  )

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>Última avaliação física</CardTitle>
            <TafBadge status={taf} />
          </div>
          <Button onClick={() => setDialog({ open: true })}>
            <Plus className="h-4 w-4" />
            Lançar avaliação
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {ultima ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="font-heading text-2xl font-bold tabular-nums">{formatDate(ultima.data)}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <ResultadoBadge resultado={ultima.resultado} />
                  </div>
                  <Detalhes avaliacao={ultima} />
                </div>
                {acoes(ultima)}
              </div>
              <Indices avaliacao={ultima} indices={indices} />
              {ultima.observacoes && <p className="whitespace-pre-line text-sm">{ultima.observacoes}</p>}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhuma avaliação física registrada.</p>
          )}
          <p className="text-xs text-muted-foreground">O TAF fica em dia por {validadeMeses} meses a partir da última avaliação.</p>
        </CardContent>
      </Card>

      {anteriores.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Histórico</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {anteriores.map((avaliacao) => (
                <li key={avaliacao._id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium tabular-nums">{formatDate(avaliacao.data)}</span>
                        <ResultadoBadge resultado={avaliacao.resultado} />
                      </div>
                      <Detalhes avaliacao={avaliacao} />
                    </div>
                    {acoes(avaliacao)}
                  </div>
                  <Indices avaliacao={avaliacao} indices={indices} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <AvaliacaoDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((atual) => ({ ...atual, open }))}
        policialId={policialId}
        nomeGuerra={nomeGuerra}
        indices={indices}
        avaliacao={dialog.avaliacao}
      />

      <AlertDialog open={!!excluir} onOpenChange={(open) => !open && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a avaliação de {excluir ? formatDate(excluir.data) : ''}?</AlertDialogTitle>
            <AlertDialogDescription>
              A avaliação sai do histórico e a situação do TAF é recalculada com a anterior.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleExcluir}
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Excluir avaliação
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

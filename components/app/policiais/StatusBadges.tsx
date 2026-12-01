import { Badge } from '@/components/ui/badge'
import { SITUACAO_OPTIONS, type Situacao } from '@/lib/domain'
import { TAF_STATUS_LABELS, type TafStatus } from '@/lib/taf'
import { optionLabel } from '@/lib/format'

export function SituacaoBadge({ situacao }: { situacao: Situacao }) {
  return (
    <Badge variant={situacao === 'ativo' ? 'secondary' : 'outline'}>
      {optionLabel(SITUACAO_OPTIONS, situacao)}
    </Badge>
  )
}

export function TafBadge({ status }: { status: TafStatus }) {
  if (status === 'em_dia') return <Badge variant="secondary">{TAF_STATUS_LABELS.em_dia}</Badge>
  return <Badge variant="warning">{TAF_STATUS_LABELS[status]}</Badge>
}

export function FichaIncompletaBadge() {
  return <Badge variant="warning">Ficha incompleta</Badge>
}

export function ArquivadoBadge() {
  return <Badge variant="outline">Arquivada</Badge>
}

export function ReciclagemBadge({ total }: { total: number }) {
  if (total === 0) return null
  return <Badge variant="warning">{total === 1 ? 'Reciclagem vencida' : `${total} reciclagens vencidas`}</Badge>
}

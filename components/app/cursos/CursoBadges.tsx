import { Badge } from '@/components/ui/badge'
import {
  STATUS_PARTICIPACAO_OPTIONS,
  STATUS_TURMA_OPTIONS,
  TIPO_CAPACITACAO_OPTIONS,
  type StatusParticipacao,
  type StatusTurma,
  type TipoCapacitacao,
} from '@/lib/domain'
import { optionLabel } from '@/lib/format'
import { validadeStatus } from '@/lib/validade'

export function TipoBadge({ tipo }: { tipo: TipoCapacitacao }) {
  return <Badge variant="outline">{optionLabel(TIPO_CAPACITACAO_OPTIONS, tipo)}</Badge>
}

export function InativoBadge() {
  return <Badge variant="outline">Inativo</Badge>
}

export function StatusTurmaBadge({ status }: { status: StatusTurma }) {
  const variant = status === 'em_andamento' ? 'default' : status === 'concluida' ? 'secondary' : 'outline'
  return <Badge variant={variant}>{optionLabel(STATUS_TURMA_OPTIONS, status)}</Badge>
}

export function StatusParticipacaoBadge({ status }: { status: StatusParticipacao }) {
  const variant =
    status === 'concluido'
      ? 'secondary'
      : status === 'reprovado' || status === 'desistente' || status === 'ausente'
        ? 'warning'
        : 'outline'
  return <Badge variant={variant}>{optionLabel(STATUS_PARTICIPACAO_OPTIONS, status)}</Badge>
}

export function ValidadeBadge({ validoAte }: { validoAte?: string | null }) {
  const status = validadeStatus(validoAte)
  if (status === 'permanente') return null
  return (
    <Badge variant={status === 'valida' ? 'secondary' : 'warning'}>
      {status === 'valida' ? 'Válido' : status === 'vencendo' ? 'Vencendo' : 'Vencido'}
    </Badge>
  )
}

import { addMonths } from 'date-fns'

export type TafStatus = 'em_dia' | 'vencido' | 'sem_registro'

export const TAF_STATUS_LABELS: Record<TafStatus, string> = {
  em_dia: 'TAF em dia',
  vencido: 'TAF vencido',
  sem_registro: 'Sem TAF',
}

export function tafStatus(
  ultima: { data: Date | string } | null | undefined,
  validadeMeses: number,
  now: Date = new Date()
): TafStatus {
  if (!ultima?.data) return 'sem_registro'
  const data = new Date(ultima.data)
  if (isNaN(data.getTime())) return 'sem_registro'
  return addMonths(data, validadeMeses) < now ? 'vencido' : 'em_dia'
}

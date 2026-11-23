import { addMonths, differenceInCalendarDays } from 'date-fns'

export type ValidadeStatus = 'valida' | 'vencendo' | 'vencida' | 'permanente'

export const VALIDADE_DIAS_ALERTA = 60

export const VALIDADE_LABELS: Record<ValidadeStatus, string> = {
  valida: 'Válida',
  vencendo: 'Vencendo',
  vencida: 'Vencida',
  permanente: 'Não vence',
}

export function calcularValidoAte(dataConclusao: Date | undefined, reciclagemMeses: number | undefined) {
  if (!dataConclusao || !reciclagemMeses) return undefined
  return addMonths(dataConclusao, reciclagemMeses)
}

export function validadeStatus(validoAte: Date | string | null | undefined, now: Date = new Date()): ValidadeStatus {
  if (!validoAte) return 'permanente'
  const data = new Date(validoAte)
  if (isNaN(data.getTime())) return 'permanente'
  const dias = differenceInCalendarDays(data, now)
  if (dias < 0) return 'vencida'
  if (dias < VALIDADE_DIAS_ALERTA) return 'vencendo'
  return 'valida'
}

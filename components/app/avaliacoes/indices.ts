import type { TafIndice } from '@/lib/domain'

export function indicesDoFormulario(config: TafIndice[], valores?: Record<string, number>) {
  const ordenados = [...config].sort((a, b) => a.ordem - b.ordem)
  return ordenados.filter((indice) => indice.ativo || (valores && valores[indice.chave] !== undefined))
}

export function numeroOuVazio(valor: string) {
  const limpo = valor.trim().replace(',', '.')
  if (limpo === '') return ''
  const numero = Number(limpo)
  return Number.isFinite(numero) ? numero : NaN
}

export function formatarIndice(valor: number, unidade: string) {
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${unidade}`
}

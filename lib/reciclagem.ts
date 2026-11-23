import type { Db, ObjectId } from 'mongodb'
import { validadeStatus, type ValidadeStatus } from '@/lib/validade'

export type CapacitacaoPolicial = {
  policialId: string
  cursoId: string
  status: ValidadeStatus
}

export async function capacitacoesDosPoliciais(db: Db, ids: ObjectId[], now: Date = new Date()) {
  if (ids.length === 0) return []
  const rows = await db
    .collection('participacoes')
    .aggregate<{ _id: { policialId: ObjectId; cursoId: ObjectId }; validoAte: Date | null; semValidade: boolean }>([
      { $match: { policialId: { $in: ids }, status: 'concluido' } },
      {
        $group: {
          _id: { policialId: '$policialId', cursoId: '$cursoId' },
          validoAte: { $max: '$validoAte' },
          semValidade: { $max: { $eq: [{ $ifNull: ['$validoAte', null] }, null] } },
        },
      },
    ])
    .toArray()
  return rows.map<CapacitacaoPolicial>((row) => ({
    policialId: row._id.policialId.toString(),
    cursoId: row._id.cursoId.toString(),
    status: row.semValidade ? 'permanente' : validadeStatus(row.validoAte, now),
  }))
}

export async function reciclagensPorPolicial(db: Db, ids: ObjectId[]) {
  const mapa = new Map<string, { vencidas: number; vencendo: number }>()
  for (const item of await capacitacoesDosPoliciais(db, ids)) {
    if (item.status !== 'vencida' && item.status !== 'vencendo') continue
    const atual = mapa.get(item.policialId) ?? { vencidas: 0, vencendo: 0 }
    if (item.status === 'vencida') atual.vencidas += 1
    else atual.vencendo += 1
    mapa.set(item.policialId, atual)
  }
  return mapa
}

import type { Db } from 'mongodb'
import { TAF_CONFIG_PADRAO, type TafConfigDoc } from '@/lib/domain'

export async function getTafConfig(db: Db): Promise<TafConfigDoc> {
  const doc = await db.collection<TafConfigDoc>('configuracoes').findOne({ _id: 'taf' })
  return doc ?? TAF_CONFIG_PADRAO
}

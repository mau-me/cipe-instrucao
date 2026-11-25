import type { Db } from 'mongodb'
import {
  CADASTRO_PUBLICO_PADRAO,
  TAF_CONFIG_PADRAO,
  type CadastroPublicoConfigDoc,
  type TafConfigDoc,
} from '@/lib/domain'

export async function getTafConfig(db: Db): Promise<TafConfigDoc> {
  const doc = await db.collection<TafConfigDoc>('configuracoes').findOne({ _id: 'taf' })
  return doc ?? TAF_CONFIG_PADRAO
}

export async function getCadastroPublicoConfig(db: Db): Promise<CadastroPublicoConfigDoc> {
  const doc = await db.collection<CadastroPublicoConfigDoc>('configuracoes').findOne({ _id: 'cadastro_publico' })
  return doc ?? CADASTRO_PUBLICO_PADRAO
}

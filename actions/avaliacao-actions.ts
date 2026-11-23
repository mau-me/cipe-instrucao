'use server'

import { revalidatePath } from 'next/cache'
import { ObjectId, type Db } from 'mongodb'
import { connectToDatabase } from '@/lib/mongodb'
import { requireActiveUser } from '@/lib/auth'
import { getTafConfig } from '@/lib/config'
import { avaliacaoLoteSchema, avaliacaoSchema } from '@/lib/validation'
import { logAudit, logAuditMany } from '@/lib/audit'
import { firstIssue } from '@/lib/serialize'
import type { AvaliacaoFisicaDoc, PolicialDoc, ResultadoTaf, TipoAvaliacao } from '@/lib/domain'

export type AvaliacaoPlain = {
  _id: string
  data: string
  tipo: TipoAvaliacao
  resultado: ResultadoTaf
  indices: Record<string, number>
  conceito?: string
  avaliador?: string
  observacoes?: string
  updatedBy: string
}

function plain(doc: AvaliacaoFisicaDoc): AvaliacaoPlain {
  return {
    _id: doc._id.toString(),
    data: doc.data.toISOString(),
    tipo: doc.tipo,
    resultado: doc.resultado,
    indices: doc.indices ?? {},
    conceito: doc.conceito,
    avaliador: doc.avaliador,
    observacoes: doc.observacoes,
    updatedBy: doc.updatedBy,
  }
}

async function chavesPermitidas(db: Db) {
  const config = await getTafConfig(db)
  return new Set(config.indices.map((indice) => indice.chave))
}

function filtrarIndices(indices: Record<string, number>, permitidas: Set<string>) {
  return Object.fromEntries(Object.entries(indices).filter(([chave]) => permitidas.has(chave)))
}

export async function recalcularUltimaAvaliacao(db: Db, policialId: ObjectId) {
  const ultima = await db
    .collection<AvaliacaoFisicaDoc>('avaliacoes_fisicas')
    .find({ policialId }, { projection: { data: 1, resultado: 1 } })
    .sort({ data: -1, createdAt: -1 })
    .limit(1)
    .next()
  await db
    .collection<PolicialDoc>('policiais')
    .updateOne(
      { _id: policialId },
      ultima
        ? { $set: { ultimaAvaliacaoFisica: { avaliacaoId: ultima._id, data: ultima.data, resultado: ultima.resultado } } }
        : { $unset: { ultimaAvaliacaoFisica: '' } }
    )
}

function revalidarPolicial(policialId: string) {
  revalidatePath('/')
  revalidatePath('/policiais')
  revalidatePath(`/policiais/${policialId}`)
}

export async function listAvaliacoesAction(policialId: string) {
  try {
    await requireActiveUser()
    if (!ObjectId.isValid(policialId)) return []
    const { db } = await connectToDatabase()
    const docs = await db
      .collection<AvaliacaoFisicaDoc>('avaliacoes_fisicas')
      .find({ policialId: new ObjectId(policialId) })
      .sort({ data: -1, createdAt: -1 })
      .limit(200)
      .toArray()
    return docs.map(plain)
  } catch (error) {
    console.error('Erro ao listar avaliações:', error)
    return []
  }
}

export async function createAvaliacaoAction(policialId: string, input: unknown) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(policialId)) return { error: 'Ficha não encontrada' }
    const parsed = avaliacaoSchema.safeParse(input)
    if (!parsed.success) return { error: firstIssue(parsed.error) }
    const { db } = await connectToDatabase()
    const _policialId = new ObjectId(policialId)
    const policial = await db.collection('policiais').findOne({ _id: _policialId }, { projection: { _id: 1 } })
    if (!policial) return { error: 'Ficha não encontrada' }

    const permitidas = await chavesPermitidas(db)
    const now = new Date()
    const _id = new ObjectId()
    await db.collection('avaliacoes_fisicas').insertOne({
      _id,
      policialId: _policialId,
      ...stripUndefined({ ...parsed.data, indices: filtrarIndices(parsed.data.indices, permitidas) }),
      createdAt: now,
      createdBy: session.matricula,
      updatedAt: now,
      updatedBy: session.matricula,
    })
    await recalcularUltimaAvaliacao(db, _policialId)
    await logAudit(db, { by: session.matricula, action: 'create', entity: 'avaliacao', entityId: _id })
    revalidarPolicial(policialId)
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao lançar avaliação:', error)
    return { error: 'Erro ao salvar a avaliação' }
  }
}

export async function updateAvaliacaoAction(id: string, input: unknown) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Avaliação não encontrada' }
    const parsed = avaliacaoSchema.safeParse(input)
    if (!parsed.success) return { error: firstIssue(parsed.error) }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const atual = await db.collection<AvaliacaoFisicaDoc>('avaliacoes_fisicas').findOne({ _id })
    if (!atual) return { error: 'Avaliação não encontrada' }

    const permitidas = await chavesPermitidas(db)
    for (const chave of Object.keys(atual.indices ?? {})) permitidas.add(chave)
    const dados = { ...parsed.data, indices: filtrarIndices(parsed.data.indices, permitidas) }
    const fields = (Object.keys(dados) as (keyof typeof dados)[]).filter(
      (key) => JSON.stringify(dados[key] ?? null) !== JSON.stringify(atual[key] ?? null)
    )
    const set: Record<string, unknown> = { updatedAt: new Date(), updatedBy: session.matricula }
    const unset: Record<string, ''> = {}
    for (const [key, value] of Object.entries(dados)) {
      if (value === undefined) unset[key] = ''
      else set[key] = value
    }
    await db
      .collection('avaliacoes_fisicas')
      .updateOne({ _id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) })
    await recalcularUltimaAvaliacao(db, atual.policialId)
    await logAudit(db, { by: session.matricula, action: 'update', entity: 'avaliacao', entityId: _id, fields })
    revalidarPolicial(atual.policialId.toString())
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao atualizar avaliação:', error)
    return { error: 'Erro ao salvar a avaliação' }
  }
}

export async function deleteAvaliacaoAction(id: string) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Avaliação não encontrada' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const atual = await db.collection<AvaliacaoFisicaDoc>('avaliacoes_fisicas').findOneAndDelete({ _id })
    if (!atual) return { error: 'Avaliação não encontrada' }
    await recalcularUltimaAvaliacao(db, atual.policialId)
    await logAudit(db, { by: session.matricula, action: 'delete', entity: 'avaliacao', entityId: _id })
    revalidarPolicial(atual.policialId.toString())
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao excluir avaliação:', error)
    return { error: 'Erro ao excluir a avaliação' }
  }
}

export async function createAvaliacoesEmLoteAction(input: unknown) {
  try {
    const session = await requireActiveUser()
    const parsed = avaliacaoLoteSchema.safeParse(input)
    if (!parsed.success) return { error: firstIssue(parsed.error) }
    const { data, tipo, avaliador, linhas } = parsed.data

    const ids = linhas.map((linha) => linha.policialId)
    if (new Set(ids).size !== ids.length) return { error: 'Há policiais repetidos na lista' }

    const { db } = await connectToDatabase()
    const policiais = await db
      .collection('policiais')
      .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } }, { projection: { _id: 1 } })
      .toArray()
    if (policiais.length !== ids.length) return { error: 'Algumas fichas não foram encontradas. Recarregue a página.' }

    const permitidas = await chavesPermitidas(db)
    const now = new Date()
    const docs = linhas.map((linha) => ({
      _id: new ObjectId(),
      policialId: new ObjectId(linha.policialId),
      data,
      tipo,
      resultado: linha.resultado,
      indices: filtrarIndices(linha.indices, permitidas),
      ...(avaliador ? { avaliador } : {}),
      ...(linha.observacoes ? { observacoes: linha.observacoes } : {}),
      createdAt: now,
      createdBy: session.matricula,
      updatedAt: now,
      updatedBy: session.matricula,
    }))
    await db.collection('avaliacoes_fisicas').insertMany(docs)
    for (const doc of docs) await recalcularUltimaAvaliacao(db, doc.policialId)
    await logAuditMany(
      db,
      docs.map((doc) => ({ by: session.matricula, action: 'create' as const, entity: 'avaliacao' as const, entityId: doc._id }))
    )
    revalidatePath('/')
    revalidatePath('/policiais')
    return { success: true as const, total: docs.length }
  } catch (error) {
    console.error('Erro ao lançar avaliações em lote:', error)
    return { error: 'Erro ao salvar as avaliações' }
  }
}

function stripUndefined<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as Partial<T>
}

'use server'

import { revalidatePath } from 'next/cache'
import { ObjectId, type Db, type Filter } from 'mongodb'
import { connectToDatabase } from '@/lib/mongodb'
import { requireActiveUser } from '@/lib/auth'
import { policialSchema } from '@/lib/validation'
import { logAudit } from '@/lib/audit'
import { getTafConfig } from '@/lib/config'
import { tafStatus, type TafStatus } from '@/lib/taf'
import { escapeRegExp } from '@/lib/utils'
import { toPlain, isDuplicateKey } from '@/lib/serialize'
import { reciclagensPorPolicial } from '@/lib/reciclagem'
import { uploadFoto, deleteArquivo } from '@/lib/gridfs'
import type { ContatoEmergencia, PolicialDoc, Situacao } from '@/lib/domain'

const CAMPOS_LEGADOS = ['contatoEmergencia', 'interesses', 'instrutorAreas'] as const

type PolicialArmazenado = PolicialDoc & { contatoEmergencia?: ContatoEmergencia }

function contatosEmergencia(doc: PolicialArmazenado): ContatoEmergencia[] {
  if (doc.contatosEmergencia) return doc.contatosEmergencia
  return doc.contatoEmergencia ? [doc.contatoEmergencia] : []
}

const MAX_PHOTO_SIZE = (parseInt(process.env.MAX_PHOTO_SIZE_MB || '2', 10) || 2) * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export type PoliciaisFiltros = {
  q?: string
  situacao?: Situacao | ''
  pelotao?: string
  taf?: TafStatus | ''
  cursoId?: string
  reciclagem?: 'vencida' | 'vencendo' | ''
  arquivados?: boolean
}

export type PolicialListItem = {
  _id: string
  matricula: string
  nomeGuerra: string
  nomeCompleto: string
  patente: string
  situacao: Situacao
  pelotao?: string
  fotoId?: string
  arquivado: boolean
  taf: TafStatus
  reciclagensVencidas: number
  reciclagensVencendo: number
}

export type PolicialPlain = Omit<
  PolicialDoc,
  '_id' | 'fotoId' | 'ultimaAvaliacaoFisica' | 'cursosExternos' | 'cursosInteresse'
> & {
  _id: string
  cursosInteresse: string[]
  fotoId?: string
  ultimaAvaliacaoFisica?: { avaliacaoId: string; data: string; resultado: string }
  cursosExternos: (Omit<PolicialDoc['cursosExternos'][number], 'conclusao'> & { conclusao?: string })[]
}

function parseDados(formData: FormData) {
  const raw = formData.get('dados')
  if (typeof raw !== 'string') return { error: 'Dados do formulário ausentes' } as const
  try {
    const parsed = policialSchema.safeParse(JSON.parse(raw))
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return { error: issue?.message || 'Dados inválidos' } as const
    }
    return { data: parsed.data } as const
  } catch {
    return { error: 'Dados do formulário inválidos' } as const
  }
}

function getFoto(formData: FormData): { file?: File; error?: string } {
  const file = formData.get('foto')
  if (!(file instanceof File) || file.size === 0) return {}
  if (!PHOTO_TYPES.includes(file.type)) return { error: 'A foto deve ser JPEG, PNG ou WEBP' }
  if (file.size > MAX_PHOTO_SIZE) {
    return { error: `A foto excede ${MAX_PHOTO_SIZE / 1024 / 1024} MB` }
  }
  return { file }
}

async function resolverCursosInteresse(db: Db, ids: string[]) {
  if (ids.length === 0) return []
  const existentes = await db
    .collection('cursos_interesse')
    .distinct('_id', { _id: { $in: ids.map((id) => new ObjectId(id)) } })
  const validos = new Set(existentes.map((id: ObjectId) => id.toString()))
  return ids.filter((id) => validos.has(id)).map((id) => new ObjectId(id))
}

async function salvarFoto(file: File, policialId: ObjectId, matricula: string, by: string) {
  const buffer = Buffer.from(await file.arrayBuffer())
  return uploadFoto(buffer, {
    filename: `${matricula}_foto.jpg`,
    contentType: file.type,
    policialId,
    enviadoPor: by,
  })
}

export async function listPoliciaisAction(filtros: PoliciaisFiltros = {}) {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    const config = await getTafConfig(db)

    const conditions: Filter<PolicialDoc>[] = [{ arquivado: filtros.arquivados ? true : { $ne: true } }]
    if (filtros.q?.trim()) {
      const term = escapeRegExp(filtros.q.trim())
      conditions.push({
        $or: [
          { nomeGuerra: { $regex: term, $options: 'i' } },
          { nomeCompleto: { $regex: term, $options: 'i' } },
          { matricula: { $regex: term, $options: 'i' } },
        ],
      })
    }
    if (filtros.situacao) conditions.push({ situacao: filtros.situacao })
    if (filtros.cursoId && ObjectId.isValid(filtros.cursoId)) {
      const concluintes = await db
        .collection('participacoes')
        .distinct('policialId', { cursoId: new ObjectId(filtros.cursoId), status: 'concluido' })
      conditions.push({ _id: { $in: concluintes as ObjectId[] } })
    }
    if (filtros.pelotao?.trim()) {
      conditions.push({ pelotao: { $regex: `^${escapeRegExp(filtros.pelotao.trim())}$`, $options: 'i' } })
    }

    const docs = await db
      .collection<PolicialDoc>('policiais')
      .find(
        { $and: conditions },
        {
          projection: {
            matricula: 1,
            nomeGuerra: 1,
            nomeCompleto: 1,
            patente: 1,
            situacao: 1,
            pelotao: 1,
            fotoId: 1,
            arquivado: 1,
            ultimaAvaliacaoFisica: 1,
          },
        }
      )
      .sort({ nomeGuerra: 1 })
      .limit(1000)
      .toArray()

    const reciclagens = await reciclagensPorPolicial(db, docs.map((doc) => doc._id))

    const policiais: PolicialListItem[] = docs
      .map((doc) => ({
        _id: doc._id.toString(),
        matricula: doc.matricula,
        nomeGuerra: doc.nomeGuerra,
        nomeCompleto: doc.nomeCompleto,
        patente: doc.patente,
        situacao: doc.situacao,
        pelotao: doc.pelotao,
        fotoId: doc.fotoId?.toString(),
        arquivado: !!doc.arquivado,
        taf: tafStatus(doc.ultimaAvaliacaoFisica, config.validadeMeses),
        reciclagensVencidas: reciclagens.get(doc._id.toString())?.vencidas ?? 0,
        reciclagensVencendo: reciclagens.get(doc._id.toString())?.vencendo ?? 0,
      }))
      .filter((item) => !filtros.taf || item.taf === filtros.taf)
      .filter((item) => {
        if (filtros.reciclagem === 'vencida') return item.reciclagensVencidas > 0
        if (filtros.reciclagem === 'vencendo') return item.reciclagensVencendo > 0
        return true
      })

    return { success: true as const, policiais }
  } catch (error) {
    console.error('Erro ao listar policiais:', error)
    return { error: 'Erro ao listar policiais' }
  }
}

export async function getPolicialAction(id: string) {
  try {
    await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Ficha não encontrada' }
    const { db } = await connectToDatabase()
    const doc = await db.collection<PolicialArmazenado>('policiais').findOne({ _id: new ObjectId(id) })
    if (!doc) return { error: 'Ficha não encontrada' }
    const config = await getTafConfig(db)
    const { contatoEmergencia: _legado, ...atual } = doc
    return {
      success: true as const,
      policial: {
        ...toPlain<PolicialPlain>(atual),
        contatosEmergencia: contatosEmergencia(doc),
        cursosInteresse: (doc.cursosInteresse ?? []).map(String),
      },
      taf: tafStatus(doc.ultimaAvaliacaoFisica, config.validadeMeses),
      tafValidadeMeses: config.validadeMeses,
    }
  } catch (error) {
    console.error('Erro ao carregar ficha:', error)
    return { error: 'Erro ao carregar ficha' }
  }
}

export async function listSugestoesAction() {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    const collection = db.collection<PolicialDoc>('policiais')
    const [pelotoes, funcoes, armamentos] = await Promise.all([
      collection.distinct('pelotao'),
      collection.distinct('funcao'),
      collection.distinct('habilitacoes.armamentos'),
    ])
    const clean = (values: unknown[]) =>
      values.filter((v): v is string => typeof v === 'string' && v.trim() !== '').sort((a, b) => a.localeCompare(b, 'pt-BR'))
    return { pelotoes: clean(pelotoes), funcoes: clean(funcoes), armamentos: clean(armamentos) }
  } catch (error) {
    console.error('Erro ao listar sugestões:', error)
    return { pelotoes: [], funcoes: [], armamentos: [] }
  }
}

export async function createPolicialAction(formData: FormData) {
  try {
    const session = await requireActiveUser()
    const parsed = parseDados(formData)
    if ('error' in parsed) return { error: parsed.error }
    const foto = getFoto(formData)
    if (foto.error) return { error: foto.error }

    const { db } = await connectToDatabase()
    const collection = db.collection('policiais')
    const existing = await collection.findOne({ matricula: parsed.data.matricula }, { projection: { _id: 1 } })
    if (existing) return { error: 'Já existe uma ficha com essa matrícula' }

    const cursosInteresse = await resolverCursosInteresse(db, parsed.data.cursosInteresse)
    const now = new Date()
    const _id = new ObjectId()
    let fotoId: ObjectId | undefined
    if (foto.file) fotoId = await salvarFoto(foto.file, _id, parsed.data.matricula, session.matricula)

    try {
      await collection.insertOne({
        _id,
        ...parsed.data,
        cursosInteresse,
        ...(fotoId ? { fotoId } : {}),
        arquivado: false,
        createdAt: now,
        createdBy: session.matricula,
        updatedAt: now,
        updatedBy: session.matricula,
      })
    } catch (insertError) {
      await deleteArquivo(fotoId)
      if (isDuplicateKey(insertError)) return { error: 'Já existe uma ficha com essa matrícula' }
      throw insertError
    }

    await logAudit(db, { by: session.matricula, action: 'create', entity: 'policial', entityId: _id })
    revalidatePath('/policiais')
    return { success: true as const, id: _id.toString() }
  } catch (error) {
    console.error('Erro ao criar ficha:', error)
    return { error: 'Erro ao salvar a ficha. Tente novamente.' }
  }
}

export async function updatePolicialAction(id: string, formData: FormData) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Ficha não encontrada' }
    const parsed = parseDados(formData)
    if ('error' in parsed) return { error: parsed.error }
    const foto = getFoto(formData)
    if (foto.error) return { error: foto.error }
    const removerFoto = formData.get('removerFoto') === '1'

    const { db } = await connectToDatabase()
    const collection = db.collection<PolicialArmazenado>('policiais')
    const _id = new ObjectId(id)
    const stored = await collection.findOne({ _id })
    if (!stored) return { error: 'Ficha não encontrada' }
    const current: PolicialDoc = { ...stored, contatosEmergencia: contatosEmergencia(stored) }

    if (parsed.data.matricula !== current.matricula) {
      const duplicate = await collection.findOne(
        { matricula: parsed.data.matricula, _id: { $ne: _id } },
        { projection: { _id: 1 } }
      )
      if (duplicate) return { error: 'Já existe uma ficha com essa matrícula' }
    }

    const changed: string[] = (Object.keys(parsed.data) as (keyof typeof parsed.data)[]).filter(
      (key) => JSON.stringify(parsed.data[key] ?? null) !== JSON.stringify(current[key as keyof PolicialDoc] ?? null)
    )

    const set: Record<string, unknown> = {
      ...parsed.data,
      cursosInteresse: await resolverCursosInteresse(db, parsed.data.cursosInteresse),
      updatedAt: new Date(),
      updatedBy: session.matricula,
    }
    const unset: Record<string, ''> = {}
    for (const campo of CAMPOS_LEGADOS) {
      if (campo in stored) unset[campo] = ''
    }
    for (const [key, value] of Object.entries(parsed.data)) {
      if (value === undefined) {
        delete set[key]
        unset[key] = ''
      }
    }

    let novaFotoId: ObjectId | undefined
    if (foto.file) {
      novaFotoId = await salvarFoto(foto.file, _id, parsed.data.matricula, session.matricula)
      set.fotoId = novaFotoId
      changed.push('fotoId')
    } else if (removerFoto && current.fotoId) {
      unset.fotoId = ''
      changed.push('fotoId')
    }

    try {
      await collection.updateOne(
        { _id },
        { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) }
      )
    } catch (updateError) {
      await deleteArquivo(novaFotoId)
      if (isDuplicateKey(updateError)) return { error: 'Já existe uma ficha com essa matrícula' }
      throw updateError
    }

    if ((novaFotoId || removerFoto) && current.fotoId) await deleteArquivo(current.fotoId)

    await logAudit(db, {
      by: session.matricula,
      action: 'update',
      entity: 'policial',
      entityId: _id,
      fields: changed,
    })
    revalidatePath('/policiais')
    revalidatePath(`/policiais/${id}`)
    return { success: true as const, id }
  } catch (error) {
    console.error('Erro ao atualizar ficha:', error)
    return { error: 'Erro ao salvar a ficha. Tente novamente.' }
  }
}

async function setArquivado(id: string, arquivado: boolean) {
  const session = await requireActiveUser()
  if (!ObjectId.isValid(id)) return { error: 'Ficha não encontrada' }
  const { db } = await connectToDatabase()
  const _id = new ObjectId(id)
  const result = await db
    .collection('policiais')
    .updateOne({ _id }, { $set: { arquivado, updatedAt: new Date(), updatedBy: session.matricula } })
  if (result.matchedCount === 0) return { error: 'Ficha não encontrada' }
  await logAudit(db, {
    by: session.matricula,
    action: arquivado ? 'archive' : 'restore',
    entity: 'policial',
    entityId: _id,
  })
  revalidatePath('/policiais')
  revalidatePath(`/policiais/${id}`)
  return { success: true as const }
}

export async function archivePolicialAction(id: string) {
  try {
    return await setArquivado(id, true)
  } catch (error) {
    console.error('Erro ao arquivar ficha:', error)
    return { error: 'Erro ao arquivar a ficha' }
  }
}

export async function restorePolicialAction(id: string) {
  try {
    return await setArquivado(id, false)
  } catch (error) {
    console.error('Erro ao restaurar ficha:', error)
    return { error: 'Erro ao restaurar a ficha' }
  }
}

export async function deletePolicialAction(id: string, matriculaConfirmacao: string) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Ficha não encontrada' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const doc = await db.collection<PolicialDoc>('policiais').findOne({ _id })
    if (!doc) return { error: 'Ficha não encontrada' }
    if (matriculaConfirmacao.trim().toUpperCase() !== doc.matricula) {
      return { error: 'A matrícula digitada não confere' }
    }

    await deleteArquivo(doc.fotoId)
    await Promise.all([
      db.collection('avaliacoes_fisicas').deleteMany({ policialId: _id }),
      db.collection('participacoes').deleteMany({ policialId: _id }),
    ])
    await db.collection('policiais').deleteOne({ _id })

    await logAudit(db, { by: session.matricula, action: 'delete', entity: 'policial', entityId: _id })
    revalidatePath('/policiais')
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao excluir ficha:', error)
    return { error: 'Erro ao excluir a ficha' }
  }
}

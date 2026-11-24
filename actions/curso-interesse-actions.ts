'use server'

import { revalidatePath } from 'next/cache'
import { ObjectId, type Db } from 'mongodb'
import { connectToDatabase } from '@/lib/mongodb'
import { requireActiveUser } from '@/lib/auth'
import { cursoInteresseSchema, type CursoInteresseData } from '@/lib/validation'
import { logAudit } from '@/lib/audit'
import { escapeRegExp } from '@/lib/utils'
import { firstIssue } from '@/lib/serialize'
import type { CursoInteresseDoc, PolicialDoc, Situacao } from '@/lib/domain'

const COLECAO = 'cursos_interesse'

export type CursoInteresseOpcao = {
  _id: string
  nome: string
  sigla?: string
  instituicao: string
  ativo: boolean
}

export type CursoInteresseListItem = CursoInteresseOpcao & {
  escolhas: number
  primeiroLugar: number
  posicaoMedia?: number
}

export type InteressadoItem = {
  _id: string
  matricula: string
  nomeGuerra: string
  patente: string
  situacao: Situacao
  posicao: number
  totalEscolhas: number
}

function opcao(doc: CursoInteresseDoc): CursoInteresseOpcao {
  return {
    _id: doc._id.toString(),
    nome: doc.nome,
    ...(doc.sigla ? { sigla: doc.sigla } : {}),
    instituicao: doc.instituicao,
    ativo: doc.ativo,
  }
}

function revalidar(id?: string) {
  revalidatePath('/cursos/interesse')
  if (id) revalidatePath(`/cursos/interesse/${id}`)
  revalidatePath('/policiais', 'layout')
}

async function duplicado(db: Db, data: CursoInteresseData, ignorar?: ObjectId) {
  const doc = await db.collection<CursoInteresseDoc>(COLECAO).findOne(
    {
      nome: { $regex: `^${escapeRegExp(data.nome)}$`, $options: 'i' },
      instituicao: { $regex: `^${escapeRegExp(data.instituicao)}$`, $options: 'i' },
      ...(ignorar ? { _id: { $ne: ignorar } } : {}),
    },
    { projection: { _id: 1 } }
  )
  return !!doc
}

export async function listCursosInteresseAction() {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    const [cursos, demanda] = await Promise.all([
      db.collection<CursoInteresseDoc>(COLECAO).find({}).sort({ ativo: -1, nome: 1 }).limit(1000).toArray(),
      db
        .collection<PolicialDoc>('policiais')
        .aggregate<{ _id: ObjectId; escolhas: number; primeiroLugar: number; posicaoMedia: number }>([
          { $match: { arquivado: { $ne: true }, 'cursosInteresse.0': { $exists: true } } },
          { $unwind: { path: '$cursosInteresse', includeArrayIndex: 'posicao' } },
          {
            $group: {
              _id: '$cursosInteresse',
              escolhas: { $sum: 1 },
              primeiroLugar: { $sum: { $cond: [{ $eq: ['$posicao', 0] }, 1, 0] } },
              posicaoMedia: { $avg: { $add: ['$posicao', 1] } },
            },
          },
        ])
        .toArray(),
    ])
    const porCurso = new Map(demanda.map((item) => [item._id.toString(), item]))
    const items: CursoInteresseListItem[] = cursos
      .map((curso) => {
        const resumo = porCurso.get(curso._id.toString())
        return {
          ...opcao(curso),
          escolhas: resumo?.escolhas ?? 0,
          primeiroLugar: resumo?.primeiroLugar ?? 0,
          ...(resumo ? { posicaoMedia: Math.round(resumo.posicaoMedia * 10) / 10 } : {}),
        }
      })
      .sort((a, b) => Number(b.ativo) - Number(a.ativo) || b.escolhas - a.escolhas || a.nome.localeCompare(b.nome, 'pt-BR'))
    return { success: true as const, cursos: items }
  } catch (error) {
    console.error('Erro ao listar cursos de interesse:', error)
    return { error: 'Erro ao listar cursos de interesse' }
  }
}

export async function listCursosInteresseOpcoesAction(): Promise<CursoInteresseOpcao[]> {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    const cursos = await db.collection<CursoInteresseDoc>(COLECAO).find({}).sort({ nome: 1 }).limit(1000).toArray()
    return cursos.map(opcao)
  } catch (error) {
    console.error('Erro ao listar opções de cursos de interesse:', error)
    return []
  }
}

export async function getCursoInteresseAction(id: string) {
  try {
    await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Curso não encontrado' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const curso = await db.collection<CursoInteresseDoc>(COLECAO).findOne({ _id })
    if (!curso) return { error: 'Curso não encontrado' }
    const policiais = await db
      .collection<PolicialDoc>('policiais')
      .find(
        { cursosInteresse: _id, arquivado: { $ne: true } },
        { projection: { matricula: 1, nomeGuerra: 1, patente: 1, situacao: 1, cursosInteresse: 1 } }
      )
      .limit(1000)
      .toArray()
    const interessados: InteressadoItem[] = policiais
      .map((doc) => {
        const lista = doc.cursosInteresse ?? []
        return {
          _id: doc._id.toString(),
          matricula: doc.matricula,
          nomeGuerra: doc.nomeGuerra,
          patente: doc.patente,
          situacao: doc.situacao,
          posicao: lista.findIndex((item) => item.equals(_id)) + 1,
          totalEscolhas: lista.length,
        }
      })
      .sort((a, b) => a.posicao - b.posicao || a.nomeGuerra.localeCompare(b.nomeGuerra, 'pt-BR'))
    return { success: true as const, curso: opcao(curso), interessados }
  } catch (error) {
    console.error('Erro ao carregar curso de interesse:', error)
    return { error: 'Erro ao carregar o curso' }
  }
}

export async function createCursoInteresseAction(input: unknown) {
  try {
    const session = await requireActiveUser()
    const parsed = cursoInteresseSchema.safeParse(input)
    if (!parsed.success) return { error: firstIssue(parsed.error) }
    const { db } = await connectToDatabase()
    if (await duplicado(db, parsed.data)) return { error: 'Esse curso já está no catálogo' }
    const now = new Date()
    const doc: CursoInteresseDoc = {
      _id: new ObjectId(),
      nome: parsed.data.nome,
      ...(parsed.data.sigla ? { sigla: parsed.data.sigla } : {}),
      instituicao: parsed.data.instituicao,
      ativo: true,
      createdAt: now,
      createdBy: session.matricula,
      updatedAt: now,
      updatedBy: session.matricula,
    }
    await db.collection<CursoInteresseDoc>(COLECAO).insertOne(doc)
    await logAudit(db, { by: session.matricula, action: 'create', entity: 'curso_interesse', entityId: doc._id })
    revalidar()
    return { success: true as const, curso: opcao(doc) }
  } catch (error) {
    console.error('Erro ao criar curso de interesse:', error)
    return { error: 'Erro ao salvar o curso. Tente novamente.' }
  }
}

export async function updateCursoInteresseAction(id: string, input: unknown) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Curso não encontrado' }
    const parsed = cursoInteresseSchema.safeParse(input)
    if (!parsed.success) return { error: firstIssue(parsed.error) }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const atual = await db.collection<CursoInteresseDoc>(COLECAO).findOne({ _id })
    if (!atual) return { error: 'Curso não encontrado' }
    if (await duplicado(db, parsed.data, _id)) return { error: 'Esse curso já está no catálogo' }

    const fields = (['nome', 'sigla', 'instituicao'] as const).filter(
      (campo) => (parsed.data[campo] ?? null) !== (atual[campo] ?? null)
    )
    await db.collection<CursoInteresseDoc>(COLECAO).updateOne(
      { _id },
      {
        $set: {
          nome: parsed.data.nome,
          instituicao: parsed.data.instituicao,
          updatedAt: new Date(),
          updatedBy: session.matricula,
          ...(parsed.data.sigla ? { sigla: parsed.data.sigla } : {}),
        },
        ...(parsed.data.sigla ? {} : { $unset: { sigla: '' as const } }),
      }
    )
    await logAudit(db, { by: session.matricula, action: 'update', entity: 'curso_interesse', entityId: _id, fields })
    revalidar(id)
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao atualizar curso de interesse:', error)
    return { error: 'Erro ao salvar o curso. Tente novamente.' }
  }
}

export async function setCursoInteresseAtivoAction(id: string, ativo: boolean) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Curso não encontrado' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const result = await db
      .collection<CursoInteresseDoc>(COLECAO)
      .updateOne({ _id }, { $set: { ativo, updatedAt: new Date(), updatedBy: session.matricula } })
    if (result.matchedCount === 0) return { error: 'Curso não encontrado' }
    await logAudit(db, {
      by: session.matricula,
      action: ativo ? 'restore' : 'archive',
      entity: 'curso_interesse',
      entityId: _id,
      fields: ['ativo'],
    })
    revalidar(id)
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao alterar curso de interesse:', error)
    return { error: 'Erro ao alterar o curso' }
  }
}

export async function deleteOrDeactivateCursoInteresseAction(id: string) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Curso não encontrado' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const curso = await db.collection<CursoInteresseDoc>(COLECAO).findOne({ _id }, { projection: { _id: 1 } })
    if (!curso) return { error: 'Curso não encontrado' }

    const escolhido = await db.collection('policiais').countDocuments({ cursosInteresse: _id }, { limit: 1 })
    if (escolhido) {
      await db
        .collection<CursoInteresseDoc>(COLECAO)
        .updateOne({ _id }, { $set: { ativo: false, updatedAt: new Date(), updatedBy: session.matricula } })
      await logAudit(db, {
        by: session.matricula,
        action: 'archive',
        entity: 'curso_interesse',
        entityId: _id,
        fields: ['ativo'],
      })
      revalidar(id)
      return { success: true as const, resultado: 'desativado' as const }
    }

    await db.collection(COLECAO).deleteOne({ _id })
    await logAudit(db, { by: session.matricula, action: 'delete', entity: 'curso_interesse', entityId: _id })
    revalidar()
    return { success: true as const, resultado: 'excluido' as const }
  } catch (error) {
    console.error('Erro ao excluir curso de interesse:', error)
    return { error: 'Erro ao excluir o curso' }
  }
}

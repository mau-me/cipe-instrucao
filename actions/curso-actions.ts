'use server'

import { revalidatePath } from 'next/cache'
import { ObjectId, type AnyBulkWriteOperation, type Filter } from 'mongodb'
import { connectToDatabase } from '@/lib/mongodb'
import { requireActiveUser } from '@/lib/auth'
import { cursoSchema } from '@/lib/validation'
import { logAudit } from '@/lib/audit'
import { escapeRegExp } from '@/lib/utils'
import { firstIssue, toPlain } from '@/lib/serialize'
import { calcularValidoAte, validadeStatus } from '@/lib/validade'
import type { Area, CursoDoc, ParticipacaoDoc, StatusTurma, TipoCapacitacao, TurmaDoc } from '@/lib/domain'

export type CursosFiltros = {
  q?: string
  tipo?: TipoCapacitacao | ''
  area?: Area | ''
  inativos?: boolean
}

export type CursoListItem = {
  _id: string
  nome: string
  sigla?: string
  tipo: TipoCapacitacao
  area: Area
  cargaHorariaPadrao?: number
  reciclagemMeses?: number
  ativo: boolean
  turmas: number
  concluintes: number
  ultimaTurma?: string
}

export type CursoPlain = Omit<CursoDoc, '_id' | 'createdAt' | 'updatedAt'> & {
  _id: string
  createdAt: string
  updatedAt: string
}

export type TurmaResumo = {
  _id: string
  codigo: string
  dataInicio: string
  dataFim?: string
  local?: string
  status: StatusTurma
  vagas?: number
  participantes: number
  concluidos: number
}

export type CursoIndicadores = {
  concluintes: number
  validos: number
  vencendo: number
  vencidos: number
}

export async function listCursosAction(filtros: CursosFiltros = {}) {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    const conditions: Filter<CursoDoc>[] = []
    if (!filtros.inativos) conditions.push({ ativo: true })
    if (filtros.tipo) conditions.push({ tipo: filtros.tipo })
    if (filtros.area) conditions.push({ area: filtros.area })
    if (filtros.q?.trim()) {
      const term = escapeRegExp(filtros.q.trim())
      conditions.push({
        $or: [{ nome: { $regex: term, $options: 'i' } }, { sigla: { $regex: term, $options: 'i' } }],
      })
    }

    const cursos = await db
      .collection<CursoDoc>('cursos')
      .find(conditions.length ? { $and: conditions } : {})
      .sort({ ativo: -1, nome: 1 })
      .limit(500)
      .toArray()
    const ids = cursos.map((curso) => curso._id)

    const [turmas, concluintes] = await Promise.all([
      db
        .collection<TurmaDoc>('turmas')
        .aggregate<{ _id: ObjectId; total: number; ultima: Date }>([
          { $match: { cursoId: { $in: ids } } },
          { $group: { _id: '$cursoId', total: { $sum: 1 }, ultima: { $max: '$dataInicio' } } },
        ])
        .toArray(),
      db
        .collection<ParticipacaoDoc>('participacoes')
        .aggregate<{ _id: ObjectId; total: number }>([
          { $match: { cursoId: { $in: ids }, status: 'concluido' } },
          { $group: { _id: { cursoId: '$cursoId', policialId: '$policialId' } } },
          { $group: { _id: '$_id.cursoId', total: { $sum: 1 } } },
        ])
        .toArray(),
    ])
    const turmasPorCurso = new Map(turmas.map((item) => [item._id.toString(), item]))
    const concluintesPorCurso = new Map(concluintes.map((item) => [item._id.toString(), item.total]))

    const items: CursoListItem[] = cursos.map((curso) => {
      const id = curso._id.toString()
      const resumo = turmasPorCurso.get(id)
      return {
        _id: id,
        nome: curso.nome,
        sigla: curso.sigla,
        tipo: curso.tipo,
        area: curso.area,
        cargaHorariaPadrao: curso.cargaHorariaPadrao,
        reciclagemMeses: curso.reciclagemMeses,
        ativo: curso.ativo,
        turmas: resumo?.total ?? 0,
        concluintes: concluintesPorCurso.get(id) ?? 0,
        ultimaTurma: resumo?.ultima?.toISOString(),
      }
    })
    return { success: true as const, cursos: items }
  } catch (error) {
    console.error('Erro ao listar cursos:', error)
    return { error: 'Erro ao listar cursos' }
  }
}

export async function listCursosOpcoesAction() {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    const cursos = await db
      .collection<CursoDoc>('cursos')
      .find({}, { projection: { nome: 1, sigla: 1 } })
      .sort({ nome: 1 })
      .toArray()
    return cursos.map((curso) => ({
      value: curso._id.toString(),
      label: curso.sigla ? `${curso.sigla} · ${curso.nome}` : curso.nome,
    }))
  } catch (error) {
    console.error('Erro ao listar opções de cursos:', error)
    return []
  }
}

export async function getCursoAction(id: string) {
  try {
    await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Curso não encontrado' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const curso = await db.collection<CursoDoc>('cursos').findOne({ _id })
    if (!curso) return { error: 'Curso não encontrado' }

    const [turmas, contagens, ultimas] = await Promise.all([
      db.collection<TurmaDoc>('turmas').find({ cursoId: _id }).sort({ dataInicio: -1 }).toArray(),
      db
        .collection<ParticipacaoDoc>('participacoes')
        .aggregate<{ _id: ObjectId; total: number; concluidos: number }>([
          { $match: { cursoId: _id } },
          {
            $group: {
              _id: '$turmaId',
              total: { $sum: 1 },
              concluidos: { $sum: { $cond: [{ $eq: ['$status', 'concluido'] }, 1, 0] } },
            },
          },
        ])
        .toArray(),
      db
        .collection<ParticipacaoDoc>('participacoes')
        .aggregate<{ _id: ObjectId; validoAte: Date | null; temSemValidade: boolean }>([
          { $match: { cursoId: _id, status: 'concluido' } },
          {
            $lookup: {
              from: 'policiais',
              localField: 'policialId',
              foreignField: '_id',
              as: 'policial',
              pipeline: [{ $project: { arquivado: 1 } }],
            },
          },
          { $match: { 'policial.0': { $exists: true }, 'policial.arquivado': { $ne: true } } },
          {
            $group: {
              _id: '$policialId',
              validoAte: { $max: '$validoAte' },
              temSemValidade: { $max: { $eq: [{ $ifNull: ['$validoAte', null] }, null] } },
            },
          },
        ])
        .toArray(),
    ])

    const porTurma = new Map(contagens.map((item) => [item._id.toString(), item]))
    const indicadores: CursoIndicadores = { concluintes: ultimas.length, validos: 0, vencendo: 0, vencidos: 0 }
    for (const item of ultimas) {
      const status = item.temSemValidade ? 'permanente' : validadeStatus(item.validoAte)
      if (status === 'vencida') indicadores.vencidos += 1
      else if (status === 'vencendo') indicadores.vencendo += 1
      else indicadores.validos += 1
    }

    const resumo: TurmaResumo[] = turmas.map((turma) => {
      const contagem = porTurma.get(turma._id.toString())
      return {
        _id: turma._id.toString(),
        codigo: turma.codigo,
        dataInicio: turma.dataInicio.toISOString(),
        dataFim: turma.dataFim?.toISOString(),
        local: turma.local,
        status: turma.status,
        vagas: turma.vagas,
        participantes: contagem?.total ?? 0,
        concluidos: contagem?.concluidos ?? 0,
      }
    })

    return { success: true as const, curso: toPlain<CursoPlain>(curso), turmas: resumo, indicadores }
  } catch (error) {
    console.error('Erro ao carregar curso:', error)
    return { error: 'Erro ao carregar curso' }
  }
}

export async function createCursoAction(input: unknown) {
  try {
    const session = await requireActiveUser()
    const parsed = cursoSchema.safeParse(input)
    if (!parsed.success) return { error: firstIssue(parsed.error) }
    const { db } = await connectToDatabase()
    const now = new Date()
    const _id = new ObjectId()
    await db.collection('cursos').insertOne({
      _id,
      ...stripUndefined(parsed.data),
      createdAt: now,
      createdBy: session.matricula,
      updatedAt: now,
      updatedBy: session.matricula,
    })
    await logAudit(db, { by: session.matricula, action: 'create', entity: 'curso', entityId: _id })
    revalidatePath('/cursos')
    return { success: true as const, id: _id.toString() }
  } catch (error) {
    console.error('Erro ao criar curso:', error)
    return { error: 'Erro ao salvar o curso. Tente novamente.' }
  }
}

export async function updateCursoAction(id: string, input: unknown) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Curso não encontrado' }
    const parsed = cursoSchema.safeParse(input)
    if (!parsed.success) return { error: firstIssue(parsed.error) }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const current = await db.collection<CursoDoc>('cursos').findOne({ _id })
    if (!current) return { error: 'Curso não encontrado' }

    const changed = (Object.keys(parsed.data) as (keyof typeof parsed.data)[]).filter(
      (key) => JSON.stringify(parsed.data[key] ?? null) !== JSON.stringify(current[key] ?? null)
    )
    const set: Record<string, unknown> = { updatedAt: new Date(), updatedBy: session.matricula }
    const unset: Record<string, ''> = {}
    for (const [key, value] of Object.entries(parsed.data)) {
      if (value === undefined) unset[key] = ''
      else set[key] = value
    }
    await db
      .collection('cursos')
      .updateOne({ _id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) })

    if (changed.includes('reciclagemMeses')) {
      await recalcularValidades(db, _id, parsed.data.reciclagemMeses, session.matricula)
    }

    await logAudit(db, { by: session.matricula, action: 'update', entity: 'curso', entityId: _id, fields: changed })
    revalidatePath('/cursos')
    revalidatePath(`/cursos/${id}`)
    return { success: true as const, id }
  } catch (error) {
    console.error('Erro ao atualizar curso:', error)
    return { error: 'Erro ao salvar o curso. Tente novamente.' }
  }
}

export async function setCursoAtivoAction(id: string, ativo: boolean) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Curso não encontrado' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const result = await db
      .collection('cursos')
      .updateOne({ _id }, { $set: { ativo, updatedAt: new Date(), updatedBy: session.matricula } })
    if (result.matchedCount === 0) return { error: 'Curso não encontrado' }
    await logAudit(db, {
      by: session.matricula,
      action: ativo ? 'restore' : 'archive',
      entity: 'curso',
      entityId: _id,
      fields: ['ativo'],
    })
    revalidatePath('/cursos')
    revalidatePath(`/cursos/${id}`)
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao alterar curso:', error)
    return { error: 'Erro ao alterar o curso' }
  }
}

export async function deleteOrDeactivateCursoAction(id: string) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Curso não encontrado' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const curso = await db.collection<CursoDoc>('cursos').findOne({ _id }, { projection: { _id: 1 } })
    if (!curso) return { error: 'Curso não encontrado' }

    const temTurmas = await db.collection('turmas').countDocuments({ cursoId: _id }, { limit: 1 })
    if (temTurmas) {
      await db
        .collection('cursos')
        .updateOne({ _id }, { $set: { ativo: false, updatedAt: new Date(), updatedBy: session.matricula } })
      await logAudit(db, { by: session.matricula, action: 'archive', entity: 'curso', entityId: _id, fields: ['ativo'] })
      revalidatePath('/cursos')
      revalidatePath(`/cursos/${id}`)
      return { success: true as const, resultado: 'desativado' as const }
    }

    await db.collection('cursos').deleteOne({ _id })
    await logAudit(db, { by: session.matricula, action: 'delete', entity: 'curso', entityId: _id })
    revalidatePath('/cursos')
    return { success: true as const, resultado: 'excluido' as const }
  } catch (error) {
    console.error('Erro ao excluir curso:', error)
    return { error: 'Erro ao excluir o curso' }
  }
}

function stripUndefined<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as Partial<T>
}

async function recalcularValidades(
  db: Awaited<ReturnType<typeof connectToDatabase>>['db'],
  cursoId: ObjectId,
  reciclagemMeses: number | undefined,
  by: string
) {
  const participacoes = await db
    .collection<ParticipacaoDoc>('participacoes')
    .find({ cursoId, status: 'concluido' }, { projection: { dataConclusao: 1 } })
    .toArray()
  const now = new Date()
  const ops: AnyBulkWriteOperation<ParticipacaoDoc>[] = participacoes.map((participacao) => {
    const validoAte = calcularValidoAte(participacao.dataConclusao, reciclagemMeses)
    return {
      updateOne: {
        filter: { _id: participacao._id },
        update: validoAte
          ? { $set: { validoAte, updatedAt: now, updatedBy: by } }
          : { $unset: { validoAte: '' }, $set: { updatedAt: now, updatedBy: by } },
      },
    }
  })
  if (ops.length) await db.collection<ParticipacaoDoc>('participacoes').bulkWrite(ops)
}

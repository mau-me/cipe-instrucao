'use server'

import { subMonths, startOfDay } from 'date-fns'
import type { ObjectId } from 'mongodb'
import { connectToDatabase } from '@/lib/mongodb'
import { requireActiveUser } from '@/lib/auth'
import { getTafConfig } from '@/lib/config'
import { capacitacoesDosPoliciais } from '@/lib/reciclagem'
import { AREA_OPTIONS, type Area, type CursoDoc, type PolicialDoc, type Situacao, type StatusTurma, type TurmaDoc } from '@/lib/domain'

export type TurmaPainel = {
  _id: string
  cursoId: string
  cursoNome: string
  codigo: string
  dataInicio: string
  dataFim?: string
  status: StatusTurma
  participantes: number
}

export type Indicadores = {
  efetivo: {
    ativos: number
    foraDeServico: number
    porSituacao: { situacao: Situacao; total: number }[]
  }
  taf: { validadeMeses: number; emDia: number; vencido: number; semRegistro: number }
  reciclagem: {
    policiaisVencidos: number
    policiaisVencendo: number
    cursos: { cursoId: string; nome: string; vencidos: number; vencendo: number }[]
  }
  turmas: { emAndamento: TurmaPainel[]; proximas: TurmaPainel[] }
  cobertura: { area: Area; rotulo: string; validos: number; percentual: number }[]
}

export async function getIndicadoresAction(): Promise<Indicadores | { error: string }> {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    const config = await getTafConfig(db)
    const now = new Date()
    const corteTaf = subMonths(now, config.validadeMeses)
    const policiais = db.collection<PolicialDoc>('policiais')
    const naoArquivado = { arquivado: { $ne: true } }
    const ativoFiltro = { ...naoArquivado, situacao: 'ativo' as const }

    const [porSituacao, tafEmDia, tafVencido, tafSem, ativosDocs, cursos, turmasAbertas] = await Promise.all([
      policiais
        .aggregate<{ _id: Situacao; total: number }>([
          { $match: naoArquivado },
          { $group: { _id: '$situacao', total: { $sum: 1 } } },
        ])
        .toArray(),
      policiais.countDocuments({ ...ativoFiltro, 'ultimaAvaliacaoFisica.data': { $gte: corteTaf } }),
      policiais.countDocuments({ ...ativoFiltro, 'ultimaAvaliacaoFisica.data': { $lt: corteTaf } }),
      policiais.countDocuments({ ...ativoFiltro, 'ultimaAvaliacaoFisica.data': { $exists: false } }),
      policiais.find(ativoFiltro, { projection: { _id: 1 } }).toArray(),
      db.collection<CursoDoc>('cursos').find({}, { projection: { nome: 1, sigla: 1, area: 1, ativo: 1 } }).toArray(),
      db
        .collection<TurmaDoc>('turmas')
        .find(
          {
            $or: [
              { status: 'em_andamento' },
              { status: 'planejada', dataInicio: { $gte: startOfDay(now) } },
            ],
          },
          { projection: { cursoId: 1, codigo: 1, dataInicio: 1, dataFim: 1, status: 1 } }
        )
        .sort({ dataInicio: 1 })
        .limit(40)
        .toArray(),
    ])

    const ativosIds: ObjectId[] = ativosDocs.map((doc) => doc._id)
    const capacitacoes = await capacitacoesDosPoliciais(db, ativosIds, now)
    const cursoPorId = new Map(cursos.map((curso) => [curso._id.toString(), curso]))

    const policiaisVencidos = new Set<string>()
    const policiaisVencendo = new Set<string>()
    const porCurso = new Map<string, { vencidos: number; vencendo: number }>()
    const validosPorArea = new Map<Area, Set<string>>()
    for (const item of capacitacoes) {
      if (item.status === 'vencida' || item.status === 'vencendo') {
        const contagem = porCurso.get(item.cursoId) ?? { vencidos: 0, vencendo: 0 }
        if (item.status === 'vencida') {
          contagem.vencidos += 1
          policiaisVencidos.add(item.policialId)
        } else {
          contagem.vencendo += 1
          policiaisVencendo.add(item.policialId)
        }
        porCurso.set(item.cursoId, contagem)
      }
      if (item.status !== 'vencida') {
        const area = cursoPorId.get(item.cursoId)?.area
        if (area) {
          const conjunto = validosPorArea.get(area) ?? new Set<string>()
          conjunto.add(item.policialId)
          validosPorArea.set(area, conjunto)
        }
      }
    }

    const ativos = porSituacao.find((item) => item._id === 'ativo')?.total ?? 0
    const foraDeServico = porSituacao.filter((item) => item._id !== 'ativo').reduce((soma, item) => soma + item.total, 0)

    const areasComCurso = new Set(cursos.filter((curso) => curso.ativo).map((curso) => curso.area))
    const cobertura = AREA_OPTIONS.filter((option) => areasComCurso.has(option.value)).map((option) => {
      const validos = validosPorArea.get(option.value)?.size ?? 0
      return {
        area: option.value,
        rotulo: option.label,
        validos,
        percentual: ativos ? Math.round((validos / ativos) * 100) : 0,
      }
    })

    const turmaIds = turmasAbertas.map((turma) => turma._id)
    const contagens = turmaIds.length
      ? await db
          .collection('participacoes')
          .aggregate<{ _id: ObjectId; total: number }>([
            { $match: { turmaId: { $in: turmaIds } } },
            { $group: { _id: '$turmaId', total: { $sum: 1 } } },
          ])
          .toArray()
      : []
    const participantesPorTurma = new Map(contagens.map((item) => [item._id.toString(), item.total]))
    const turmaPainel = (turma: TurmaDoc): TurmaPainel => {
      const curso = cursoPorId.get(turma.cursoId.toString())
      return {
        _id: turma._id.toString(),
        cursoId: turma.cursoId.toString(),
        cursoNome: curso ? curso.sigla ?? curso.nome : 'Curso removido',
        codigo: turma.codigo,
        dataInicio: turma.dataInicio.toISOString(),
        dataFim: turma.dataFim?.toISOString(),
        status: turma.status,
        participantes: participantesPorTurma.get(turma._id.toString()) ?? 0,
      }
    }

    return {
      efetivo: {
        ativos,
        foraDeServico,
        porSituacao: porSituacao
          .filter((item) => item._id !== 'ativo')
          .map((item) => ({ situacao: item._id, total: item.total }))
          .sort((a, b) => b.total - a.total),
      },
      taf: { validadeMeses: config.validadeMeses, emDia: tafEmDia, vencido: tafVencido, semRegistro: tafSem },
      reciclagem: {
        policiaisVencidos: policiaisVencidos.size,
        policiaisVencendo: policiaisVencendo.size,
        cursos: Array.from(porCurso.entries())
          .map(([cursoId, contagem]) => ({
            cursoId,
            nome: cursoPorId.get(cursoId)?.sigla ?? cursoPorId.get(cursoId)?.nome ?? 'Curso removido',
            ...contagem,
          }))
          .sort((a, b) => b.vencidos - a.vencidos || b.vencendo - a.vencendo)
          .slice(0, 6),
      },
      turmas: {
        emAndamento: turmasAbertas.filter((turma) => turma.status === 'em_andamento').map(turmaPainel),
        proximas: turmasAbertas.filter((turma) => turma.status === 'planejada').slice(0, 5).map(turmaPainel),
      },
      cobertura,
    }
  } catch (error) {
    console.error('Erro ao calcular indicadores:', error)
    return { error: 'Erro ao carregar os indicadores' }
  }
}

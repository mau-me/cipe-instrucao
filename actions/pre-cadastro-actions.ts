'use server'

import { createHash } from 'crypto'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { ObjectId, type Db } from 'mongodb'
import type { ZodType } from 'zod'
import { connectToDatabase } from '@/lib/mongodb'
import { requireActiveUser } from '@/lib/auth'
import { atualizacaoCadastroSchema, policialSchema, preCadastroSchema } from '@/lib/validation'
import {
  atualizacaoVazia,
  compararFichas,
  fichaComparavel,
  mesclarAtualizacao,
  type AlteracaoCadastro,
} from '@/lib/atualizacao-cadastro'
import { logAudit } from '@/lib/audit'
import { getCadastroPublicoConfig } from '@/lib/config'
import { mesmoCodigo } from '@/lib/cadastro-publico'
import { deleteArquivo, vincularFotoAoPolicial } from '@/lib/gridfs'
import { rotuloCursoInteresse } from '@/components/app/cursos/curso-interesse'
import { firstIssue, toPlain, isDuplicateKey } from '@/lib/serialize'
import {
  contatosEmergencia,
  criarCursosSugeridos,
  fichaParaCadastro,
  getFoto,
  gravarFichaRevisada,
  inserirPolicial,
  matriculaEmUso,
  resolverEscolhasPreCadastro,
  salvarFoto,
  substituirSugeridos,
  type PolicialArmazenado,
  type PreCadastroDoc,
} from '@/lib/policial-ficha'
import {
  CADASTRO_POR_IP_HORA,
  CONSULTAS_POR_IP_HORA,
  MAX_PRE_CADASTROS_PENDENTES,
  SUGERIDO_PREFIXO,
  type CursoInteresseDoc,
} from '@/lib/domain'
import type { FichaInicial } from '@/actions/policial-actions'

const COLECAO = 'pre_cadastros'
const ENVIADO_POR = 'cadastro_publico'
const LINK_INDISPONIVEL = 'Este link de cadastro não está mais disponível. Procure a Coordenação de Instrução.'
const MENSAGEM_CADASTRO = {
  nao_encontrada: 'Matrícula não encontrada. Procure a Coordenação de Instrução.',
  arquivada: 'Esta ficha está arquivada. Procure a Coordenação de Instrução.',
  enviada: 'Sua ficha já foi enviada e aguarda revisão da Coordenação de Instrução.',
} as const

export type PreCadastroListItem = {
  _id: string
  matricula: string
  nomeGuerra: string
  nomeCompleto: string
  patente: string
  fotoId?: string
  sugeridos: number
  atualizacao: boolean
  createdAt: string
}

export type PreCadastroPlain = {
  _id: string
  createdAt: string
  ficha: FichaInicial
  atualizacao?: { alteracoes: AlteracaoCadastro[]; fotoEnviada: boolean; fotoAtualId?: string }
}

function parseDados<T>(formData: FormData, schema: ZodType<T>) {
  const raw = formData.get('dados')
  if (typeof raw !== 'string') return { error: 'Dados do formulário ausentes' } as const
  try {
    const parsed = schema.safeParse(JSON.parse(raw))
    if (!parsed.success) return { error: parsed.error.issues[0]?.message || 'Dados inválidos' } as const
    return { data: parsed.data } as const
  } catch {
    return { error: 'Dados do formulário inválidos' } as const
  }
}

async function linkValido(codigo: unknown) {
  if (typeof codigo !== 'string' || !codigo) return null
  const { db } = await connectToDatabase()
  const config = await getCadastroPublicoConfig(db)
  if (!config.ativo || !mesmoCodigo(codigo, config.codigo)) return null
  return db
}

export async function consultarMatriculaCadastroAction(codigo: string, matriculaInformada: string) {
  try {
    const db = await linkValido(codigo)
    if (!db) return { error: LINK_INDISPONIVEL }
    const matricula = policialSchema.shape.matricula.safeParse(matriculaInformada)
    if (!matricula.success) return { error: firstIssue(matricula.error) }

    const ipHash = hashIp()
    if (ipHash) {
      const consultas = db.collection('consultas_cadastro')
      const recentes = await consultas.countDocuments({ ipHash, at: { $gte: new Date(Date.now() - 60 * 60 * 1000) } })
      if (recentes >= CONSULTAS_POR_IP_HORA) return { error: 'Muitas consultas a partir desta conexão. Tente de novo mais tarde.' }
      await consultas.insertOne({ ipHash, at: new Date() })
    }

    const ficha = await fichaParaCadastro(db, matricula.data)
    if (ficha.situacao !== 'pendente' && ficha.situacao !== 'atualizacao') return { error: MENSAGEM_CADASTRO[ficha.situacao] }
    return {
      success: true as const,
      atualizacao: ficha.situacao === 'atualizacao',
      matricula: matricula.data,
      nomeCompleto: ficha.policial.nomeCompleto ?? '',
      nomeGuerra: ficha.policial.nomeGuerra ?? '',
      patente: ficha.policial.patente ?? '',
    }
  } catch (error) {
    console.error('Erro ao consultar matrícula:', error)
    return { error: 'Não foi possível consultar a matrícula. Tente novamente.' }
  }
}

function hashIp() {
  const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() || headers().get('x-real-ip')?.trim()
  if (!ip) return undefined
  return createHash('sha256').update(`${ip}:${process.env.JWT_SECRET}`).digest('hex')
}

export async function enviarPreCadastroAction(codigo: string, formData: FormData) {
  try {
    const db = await linkValido(codigo)
    if (!db) return { error: LINK_INDISPONIVEL }

    if (formData.get('site')) return { success: true as const }
    if (formData.get('aceite') !== '1') return { error: 'Confirme a declaração no fim do formulário' }

    const parsed = parseDados(formData, atualizacaoCadastroSchema)
    if ('error' in parsed) return { error: parsed.error }
    const foto = getFoto(formData)
    if (foto.error) return { error: foto.error }

    const collection = db.collection<PreCadastroDoc>(COLECAO)
    const ipHash = hashIp()
    const [recentes, pendentes] = await Promise.all([
      ipHash
        ? collection.countDocuments({ ipHash, createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) } })
        : 0,
      collection.estimatedDocumentCount(),
    ])
    if (recentes >= CADASTRO_POR_IP_HORA) {
      return { error: 'Muitos envios a partir desta conexão. Tente de novo mais tarde.' }
    }
    if (pendentes >= MAX_PRE_CADASTROS_PENDENTES) {
      return { error: 'O cadastro está temporariamente indisponível. Procure a Coordenação de Instrução.' }
    }

    const ficha = await fichaParaCadastro(db, parsed.data.matricula)
    if (ficha.situacao !== 'pendente' && ficha.situacao !== 'atualizacao') return { error: MENSAGEM_CADASTRO[ficha.situacao] }
    const atualizacao = ficha.situacao === 'atualizacao'
    if (!atualizacao && !parsed.data.situacao) return { error: 'Situação obrigatória' }
    if (atualizacao && !foto.file && atualizacaoVazia(ficha.policial, parsed.data)) {
      return { error: 'Preencha ao menos um campo ou escolha uma foto para atualizar' }
    }

    const _id = new ObjectId()
    const cursosInteresse = await resolverEscolhasPreCadastro(db, parsed.data.cursosInteresse)
    let fotoId: ObjectId | undefined
    if (foto.file) fotoId = await salvarFoto(foto.file, { preCadastroId: _id }, parsed.data.matricula, ENVIADO_POR)

    try {
      await collection.insertOne({
        _id,
        ...(atualizacao ? { tipo: 'atualizacao' as const } : {}),
        policialId: ficha.policial._id,
        dados: {
          ...parsed.data,
          cursosInteresse,
          cursosSugeridos: parsed.data.cursosSugeridos.filter((curso) =>
            cursosInteresse.includes(`${SUGERIDO_PREFIXO}${curso.id}`)
          ),
        },
        ...(fotoId ? { fotoId } : {}),
        ...(ipHash ? { ipHash } : {}),
        createdAt: new Date(),
      })
    } catch (insertError) {
      await deleteArquivo(fotoId)
      if (isDuplicateKey(insertError)) return { error: MENSAGEM_CADASTRO.enviada }
      throw insertError
    }

    await logAudit(db, { by: ENVIADO_POR, action: 'create', entity: 'pre_cadastro', entityId: _id })
    revalidatePath('/policiais')
    revalidatePath('/policiais/pre-cadastros')
    revalidatePath('/')
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao enviar pré-cadastro:', error)
    return { error: 'Não foi possível enviar a ficha. Tente novamente.' }
  }
}

export async function listPreCadastrosAction(): Promise<PreCadastroListItem[]> {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    const docs = await db.collection<PreCadastroDoc>(COLECAO).find({}).sort({ createdAt: 1 }).limit(500).toArray()
    return docs.map((doc) => ({
      _id: doc._id.toString(),
      matricula: doc.dados.matricula,
      nomeGuerra: doc.dados.nomeGuerra,
      nomeCompleto: doc.dados.nomeCompleto,
      patente: doc.dados.patente,
      fotoId: doc.fotoId?.toString(),
      sugeridos: doc.dados.cursosSugeridos?.length ?? 0,
      atualizacao: doc.tipo === 'atualizacao',
      createdAt: doc.createdAt.toISOString(),
    }))
  } catch (error) {
    console.error('Erro ao listar pré-cadastros:', error)
    return []
  }
}

export async function contarPreCadastrosAction(): Promise<number> {
  try {
    await requireActiveUser()
    const { db } = await connectToDatabase()
    return await db.collection(COLECAO).estimatedDocumentCount()
  } catch (error) {
    console.error('Erro ao contar pré-cadastros:', error)
    return 0
  }
}

async function rotulosCursos(db: Db, ids: string[], sugeridos: PreCadastroDoc['dados']['cursosSugeridos']) {
  const cursos = await db
    .collection<CursoInteresseDoc>('cursos_interesse')
    .find({ _id: { $in: ids.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id)) } })
    .toArray()
  const nomes = new Map<string, string>([
    ...cursos.map((curso): [string, string] => [curso._id.toString(), rotuloCursoInteresse(curso)]),
    ...sugeridos.map((curso): [string, string] => [
      `${SUGERIDO_PREFIXO}${curso.id}`,
      `${rotuloCursoInteresse(curso)} (sugerido)`,
    ]),
  ])
  return (id: string) => nomes.get(id) ?? 'Curso fora do catálogo'
}

export async function getPreCadastroAction(id: string) {
  try {
    await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Pré-cadastro não encontrado' }
    const { db } = await connectToDatabase()
    const doc = await db.collection<PreCadastroDoc>(COLECAO).findOne({ _id: new ObjectId(id) })
    if (!doc) return { error: 'Pré-cadastro não encontrado' }
    const cursosSugeridos = doc.dados.cursosSugeridos ?? []
    const policial =
      doc.tipo === 'atualizacao' && doc.policialId
        ? await db.collection<PolicialArmazenado>('policiais').findOne({ _id: doc.policialId })
        : null
    if (policial) {
      const atual = fichaComparavel({ ...policial, contatosEmergencia: contatosEmergencia(policial) })
      const mesclada = mesclarAtualizacao(atual, doc.dados)
      const nomeCurso = await rotulosCursos(db, mesclada.cursosInteresse, cursosSugeridos)
      const preCadastro: PreCadastroPlain = {
        _id: doc._id.toString(),
        createdAt: doc.createdAt.toISOString(),
        ficha: {
          ...toPlain<FichaInicial>(mesclada),
          cursosSugeridos,
          _id: doc._id.toString(),
          fotoId: (doc.fotoId ?? policial.fotoId)?.toString(),
        },
        atualizacao: {
          alteracoes: compararFichas(atual, mesclada, nomeCurso),
          fotoEnviada: !!doc.fotoId,
          fotoAtualId: policial.fotoId?.toString(),
        },
      }
      return { success: true as const, preCadastro }
    }
    const preCadastro: PreCadastroPlain = {
      _id: doc._id.toString(),
      createdAt: doc.createdAt.toISOString(),
      ficha: {
        ...toPlain<FichaInicial>(doc.dados),
        cursosSugeridos,
        _id: doc._id.toString(),
        fotoId: doc.fotoId?.toString(),
      },
      ...(doc.tipo === 'atualizacao' ? { atualizacao: { alteracoes: [], fotoEnviada: !!doc.fotoId } } : {}),
    }
    return { success: true as const, preCadastro }
  } catch (error) {
    console.error('Erro ao carregar pré-cadastro:', error)
    return { error: 'Erro ao carregar o pré-cadastro' }
  }
}

function camposAlterados(
  policial: PolicialArmazenado,
  ficha: Parameters<typeof gravarFichaRevisada>[2],
  fotoAlterada: boolean
) {
  const antes = fichaComparavel({ ...policial, contatosEmergencia: contatosEmergencia(policial) })
  const campos = new Set(compararFichas(antes, ficha).map((alteracao) => alteracao.campo))
  if (ficha.matricula !== policial.matricula) campos.add('matricula')
  if (fotoAlterada) campos.add('fotoId')
  return Array.from(campos)
}

export async function aprovarPreCadastroAction(id: string, formData: FormData) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Pré-cadastro não encontrado' }
    const parsed = parseDados(formData, preCadastroSchema)
    if ('error' in parsed) return { error: parsed.error }
    const foto = getFoto(formData)
    if (foto.error) return { error: foto.error }
    const removerFoto = formData.get('removerFoto') === '1'

    const { db } = await connectToDatabase()
    const preCadastroId = new ObjectId(id)
    const preCadastro = await db.collection<PreCadastroDoc>(COLECAO).findOne({ _id: preCadastroId })
    if (!preCadastro) return { error: 'Pré-cadastro não encontrado. Talvez já tenha sido analisado.' }

    const policialId = preCadastro.policialId
    const atualizacao = preCadastro.tipo === 'atualizacao'
    const fichaIndisponivel = atualizacao
      ? 'A ficha deste policial não existe mais. Rejeite esta atualização.'
      : 'A ficha deste policial já foi completada. Rejeite este pré-cadastro.'
    const policialAtual = policialId
      ? await db
          .collection<PolicialArmazenado>('policiais')
          .findOne({ _id: policialId, cadastroPendente: atualizacao ? { $ne: true } : true })
      : null
    if ((policialId || atualizacao) && !policialAtual) return { error: fichaIndisponivel }

    const emUso = await matriculaEmUso(db, parsed.data.matricula, preCadastroId, policialId)
    if (emUso === 'policial') return { error: 'Já existe uma ficha com essa matrícula' }
    if (emUso === 'pre_cadastro') return { error: 'Há outro pré-cadastro pendente com essa matrícula' }

    const { cursosSugeridos, ...dados } = parsed.data
    const sugeridos = await criarCursosSugeridos(db, cursosSugeridos, session.matricula)
    const ficha = { ...dados, cursosInteresse: substituirSugeridos(dados.cursosInteresse, sugeridos) }

    const _id = policialId ?? new ObjectId()
    const manterFotoEnviada = !foto.file && !removerFoto && !!preCadastro.fotoId
    const novaFotoId = foto.file
      ? await salvarFoto(foto.file, { policialId: _id }, parsed.data.matricula, session.matricula)
      : undefined
    const fotoId = manterFotoEnviada ? preCadastro.fotoId : novaFotoId
    const apagarFotoAtual = removerFoto && !foto.file && !preCadastro.fotoId

    try {
      if (policialId) {
        const gravou = await gravarFichaRevisada(db, policialId, ficha, {
          atualizacao,
          fotoId,
          removerFoto: apagarFotoAtual,
          by: session.matricula,
        })
        if (!gravou) {
          await deleteArquivo(novaFotoId)
          return { error: fichaIndisponivel }
        }
      } else {
        await inserirPolicial(db, ficha, { _id, fotoId, by: session.matricula })
      }
    } catch (insertError) {
      await deleteArquivo(novaFotoId)
      if (isDuplicateKey(insertError)) return { error: 'Já existe uma ficha com essa matrícula' }
      throw insertError
    }

    if (manterFotoEnviada && preCadastro.fotoId) await vincularFotoAoPolicial(preCadastro.fotoId, _id)
    else await deleteArquivo(preCadastro.fotoId)
    if (fotoId || apagarFotoAtual) await deleteArquivo(policialAtual?.fotoId)
    await db.collection(COLECAO).deleteOne({ _id: preCadastroId })

    await logAudit(db, { by: session.matricula, action: 'approve', entity: 'pre_cadastro', entityId: preCadastroId })
    await logAudit(
      db,
      policialAtual
        ? {
            by: session.matricula,
            action: 'update',
            entity: 'policial',
            entityId: _id,
            fields: atualizacao
              ? camposAlterados(policialAtual, ficha, !!fotoId || (apagarFotoAtual && !!policialAtual.fotoId))
              : [...Object.keys(ficha), 'cadastroPendente'],
          }
        : { by: session.matricula, action: 'create', entity: 'policial', entityId: _id }
    )
    revalidatePath('/policiais')
    if (sugeridos.size) revalidatePath('/cursos/interesse')
    revalidatePath('/policiais/pre-cadastros')
    revalidatePath('/')
    revalidatePath(`/policiais/${_id.toString()}`)
    return { success: true as const, id: _id.toString() }
  } catch (error) {
    console.error('Erro ao aprovar pré-cadastro:', error)
    return { error: 'Erro ao aprovar o pré-cadastro. Tente novamente.' }
  }
}

export async function rejeitarPreCadastroAction(id: string) {
  try {
    const session = await requireActiveUser()
    if (!ObjectId.isValid(id)) return { error: 'Pré-cadastro não encontrado' }
    const { db } = await connectToDatabase()
    const _id = new ObjectId(id)
    const preCadastro = await db.collection<PreCadastroDoc>(COLECAO).findOneAndDelete({ _id })
    if (!preCadastro) return { error: 'Pré-cadastro não encontrado. Talvez já tenha sido analisado.' }
    await deleteArquivo(preCadastro.fotoId)
    await logAudit(db, { by: session.matricula, action: 'reject', entity: 'pre_cadastro', entityId: _id })
    revalidatePath('/policiais')
    revalidatePath('/policiais/pre-cadastros')
    revalidatePath('/')
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao rejeitar pré-cadastro:', error)
    return { error: 'Erro ao rejeitar o pré-cadastro' }
  }
}

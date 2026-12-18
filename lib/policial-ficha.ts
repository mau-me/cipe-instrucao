import { ObjectId, type Db } from 'mongodb'
import { uploadFoto } from '@/lib/gridfs'
import { logAudit } from '@/lib/audit'
import { cursoInteresseDuplicado } from '@/lib/curso-interesse'
import {
  SUGERIDO_PREFIXO,
  type ContatoEmergencia,
  type CursoInteresseDoc,
  type CursoSugerido,
  type PolicialDoc,
} from '@/lib/domain'
import type { AtualizacaoCadastroData, PolicialData } from '@/lib/validation'

export interface PreCadastroDoc {
  _id: ObjectId
  tipo?: 'atualizacao'
  dados: AtualizacaoCadastroData
  policialId?: ObjectId
  fotoId?: ObjectId
  ipHash?: string
  createdAt: Date
}

export const CAMPOS_LEGADOS = ['contatoEmergencia', 'interesses', 'instrutorAreas'] as const

export type PolicialArmazenado = PolicialDoc & { contatoEmergencia?: ContatoEmergencia }

export function contatosEmergencia(doc: PolicialArmazenado): ContatoEmergencia[] {
  if (doc.contatosEmergencia) return doc.contatosEmergencia
  return doc.contatoEmergencia ? [doc.contatoEmergencia] : []
}

const MAX_PHOTO_SIZE = (parseInt(process.env.MAX_PHOTO_SIZE_MB || '2', 10) || 2) * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function getFoto(formData: FormData): { file?: File; error?: string } {
  const file = formData.get('foto')
  if (!(file instanceof File) || file.size === 0) return {}
  if (!PHOTO_TYPES.includes(file.type)) return { error: 'A foto deve ser JPEG, PNG ou WEBP' }
  if (file.size > MAX_PHOTO_SIZE) {
    return { error: `A foto excede ${MAX_PHOTO_SIZE / 1024 / 1024} MB` }
  }
  return { file }
}

const OBJECT_ID = /^[a-f0-9]{24}$/i

export async function resolverCursosInteresse(db: Db, entrada: string[], somenteAtivos = false) {
  const ids = entrada.filter((id) => OBJECT_ID.test(id))
  if (ids.length === 0) return []
  const existentes = await db
    .collection('cursos_interesse')
    .distinct('_id', {
      _id: { $in: ids.map((id) => new ObjectId(id)) },
      ...(somenteAtivos ? { ativo: true } : {}),
    })
  const validos = new Set(existentes.map((id: ObjectId) => id.toString()))
  return ids.filter((id) => validos.has(id)).map((id) => new ObjectId(id))
}

export async function resolverEscolhasPreCadastro(db: Db, escolhas: string[]) {
  const validos = new Set((await resolverCursosInteresse(db, escolhas, true)).map(String))
  return escolhas.filter((escolha) => escolha.startsWith(SUGERIDO_PREFIXO) || validos.has(escolha))
}

export async function criarCursosSugeridos(db: Db, sugeridos: CursoSugerido[], by: string) {
  const mapa = new Map<string, ObjectId>()
  for (const sugerido of sugeridos) {
    const existente = await cursoInteresseDuplicado(db, sugerido)
    if (existente) {
      mapa.set(sugerido.id, existente)
      continue
    }
    const now = new Date()
    const doc: CursoInteresseDoc = {
      _id: new ObjectId(),
      nome: sugerido.nome,
      ...(sugerido.sigla ? { sigla: sugerido.sigla } : {}),
      instituicao: sugerido.instituicao,
      ativo: true,
      createdAt: now,
      createdBy: by,
      updatedAt: now,
      updatedBy: by,
    }
    await db.collection<CursoInteresseDoc>('cursos_interesse').insertOne(doc)
    await logAudit(db, { by, action: 'create', entity: 'curso_interesse', entityId: doc._id })
    mapa.set(sugerido.id, doc._id)
  }
  return mapa
}

export function substituirSugeridos(escolhas: string[], mapa: Map<string, ObjectId>) {
  const vistos = new Set<string>()
  return escolhas.flatMap((escolha) => {
    const id = escolha.startsWith(SUGERIDO_PREFIXO)
      ? mapa.get(escolha.slice(SUGERIDO_PREFIXO.length))?.toString()
      : escolha
    if (!id || vistos.has(id)) return []
    vistos.add(id)
    return [id]
  })
}

export async function salvarFoto(
  file: File,
  dono: { policialId?: ObjectId; preCadastroId?: ObjectId },
  matricula: string,
  by: string
) {
  const buffer = Buffer.from(await file.arrayBuffer())
  return uploadFoto(buffer, {
    filename: `${matricula}_foto.jpg`,
    contentType: file.type,
    ...dono,
    enviadoPor: by,
  })
}

export async function matriculaEmUso(
  db: Db,
  matricula: string,
  ignorarPreCadastro?: ObjectId,
  ignorarPolicial?: ObjectId
) {
  const [policial, preCadastro] = await Promise.all([
    db
      .collection('policiais')
      .findOne({ matricula, ...(ignorarPolicial ? { _id: { $ne: ignorarPolicial } } : {}) }, { projection: { _id: 1 } }),
    db
      .collection('pre_cadastros')
      .findOne(
        { 'dados.matricula': matricula, ...(ignorarPreCadastro ? { _id: { $ne: ignorarPreCadastro } } : {}) },
        { projection: { _id: 1 } }
      ),
  ])
  if (policial) return 'policial' as const
  if (preCadastro) return 'pre_cadastro' as const
  return null
}

export async function fichaParaCadastro(db: Db, matricula: string) {
  const policial = await db
    .collection<PolicialDoc>('policiais')
    .findOne({ matricula }, { projection: { nomeCompleto: 1, nomeGuerra: 1, patente: 1, cadastroPendente: 1, arquivado: 1 } })
  if (!policial) return { situacao: 'nao_encontrada' as const }
  if (!policial.cadastroPendente && policial.arquivado) return { situacao: 'arquivada' as const }
  const enviado = await db.collection('pre_cadastros').findOne({ 'dados.matricula': matricula }, { projection: { _id: 1 } })
  if (enviado) return { situacao: 'enviada' as const }
  return { situacao: policial.cadastroPendente ? ('pendente' as const) : ('atualizacao' as const), policial }
}

export async function gravarFichaRevisada(
  db: Db,
  policialId: ObjectId,
  dados: PolicialData,
  opcoes: { atualizacao: boolean; fotoId?: ObjectId; removerFoto?: boolean; by: string }
) {
  const cursosInteresse = await resolverCursosInteresse(db, dados.cursosInteresse)
  const set: Record<string, unknown> = {
    ...dados,
    cursosInteresse,
    ...(opcoes.fotoId ? { fotoId: opcoes.fotoId } : {}),
    updatedAt: new Date(),
    updatedBy: opcoes.by,
  }
  const unset: Record<string, ''> = { cadastroPendente: '' }
  for (const campo of CAMPOS_LEGADOS) unset[campo] = ''
  if (opcoes.removerFoto && !opcoes.fotoId) unset.fotoId = ''
  for (const [key, value] of Object.entries(set)) {
    if (value === undefined) {
      delete set[key]
      unset[key] = ''
    }
  }
  const result = await db
    .collection('policiais')
    .updateOne({ _id: policialId, cadastroPendente: opcoes.atualizacao ? { $ne: true } : true }, { $set: set, $unset: unset })
  return result.matchedCount === 1
}

export async function inserirPolicial(
  db: Db,
  dados: PolicialData,
  opcoes: { _id: ObjectId; fotoId?: ObjectId; by: string }
) {
  const cursosInteresse = await resolverCursosInteresse(db, dados.cursosInteresse)
  const now = new Date()
  await db.collection('policiais').insertOne({
    _id: opcoes._id,
    ...dados,
    cursosInteresse,
    ...(opcoes.fotoId ? { fotoId: opcoes.fotoId } : {}),
    arquivado: false,
    createdAt: now,
    createdBy: opcoes.by,
    updatedAt: now,
    updatedBy: opcoes.by,
  })
}

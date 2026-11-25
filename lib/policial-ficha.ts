import { ObjectId, type Db } from 'mongodb'
import { uploadFoto } from '@/lib/gridfs'
import type { PolicialData } from '@/lib/validation'

export interface PreCadastroDoc {
  _id: ObjectId
  dados: PolicialData
  fotoId?: ObjectId
  ipHash?: string
  createdAt: Date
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

export async function resolverCursosInteresse(db: Db, ids: string[], somenteAtivos = false) {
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

export async function matriculaEmUso(db: Db, matricula: string, ignorarPreCadastro?: ObjectId) {
  const [policial, preCadastro] = await Promise.all([
    db.collection('policiais').findOne({ matricula }, { projection: { _id: 1 } }),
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

import type { Db, ObjectId } from 'mongodb'
import { escapeRegExp } from '@/lib/utils'
import type { CursoInteresseDoc } from '@/lib/domain'

export async function cursoInteresseDuplicado(
  db: Db,
  data: { nome: string; instituicao: string },
  ignorar?: ObjectId
) {
  const doc = await db.collection<CursoInteresseDoc>('cursos_interesse').findOne(
    {
      nome: { $regex: `^${escapeRegExp(data.nome)}$`, $options: 'i' },
      instituicao: { $regex: `^${escapeRegExp(data.instituicao)}$`, $options: 'i' },
      ...(ignorar ? { _id: { $ne: ignorar } } : {}),
    },
    { projection: { _id: 1 } }
  )
  return doc?._id ?? null
}

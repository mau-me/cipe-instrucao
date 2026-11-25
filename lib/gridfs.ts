import { GridFSBucket, ObjectId, type Db } from 'mongodb'
import { connectToDatabase } from '@/lib/mongodb'

const BUCKET = 'arquivos'

function bucketFor(db: Db) {
  return new GridFSBucket(db, { bucketName: BUCKET })
}

export async function uploadFoto(
  buffer: Buffer,
  data: { filename: string; contentType: string; policialId?: ObjectId; preCadastroId?: ObjectId; enviadoPor: string }
): Promise<ObjectId> {
  const { db } = await connectToDatabase()
  const bucket = bucketFor(db)
  return new Promise((resolve, reject) => {
    const stream = bucket.openUploadStream(data.filename, {
      metadata: {
        contentType: data.contentType,
        tipo: 'foto',
        ...(data.policialId ? { policialId: data.policialId } : {}),
        ...(data.preCadastroId ? { preCadastroId: data.preCadastroId } : {}),
        enviadoPor: data.enviadoPor,
      },
    })
    stream.on('error', reject)
    stream.on('finish', () => resolve(stream.id as ObjectId))
    stream.end(buffer)
  })
}

export async function getArquivo(id: string): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!ObjectId.isValid(id)) return null
  const { db } = await connectToDatabase()
  const _id = new ObjectId(id)
  const file = await db.collection(`${BUCKET}.files`).findOne({ _id })
  if (!file) return null
  const chunks: Buffer[] = []
  await new Promise<void>((resolve, reject) => {
    bucketFor(db)
      .openDownloadStream(_id)
      .on('data', (chunk: Buffer) => chunks.push(chunk))
      .on('error', reject)
      .on('end', () => resolve())
  })
  return {
    buffer: Buffer.concat(chunks),
    contentType: file.metadata?.contentType || 'image/jpeg',
  }
}

export async function vincularFotoAoPolicial(fotoId: ObjectId, policialId: ObjectId): Promise<void> {
  const { db } = await connectToDatabase()
  await db
    .collection(`${BUCKET}.files`)
    .updateOne({ _id: fotoId }, { $set: { 'metadata.policialId': policialId }, $unset: { 'metadata.preCadastroId': '' } })
}

export async function deleteArquivo(id: ObjectId | string | undefined | null): Promise<void> {
  if (!id) return
  const _id = typeof id === 'string' ? (ObjectId.isValid(id) ? new ObjectId(id) : null) : id
  if (!_id) return
  const { db } = await connectToDatabase()
  try {
    await bucketFor(db).delete(_id)
  } catch {
    return
  }
}

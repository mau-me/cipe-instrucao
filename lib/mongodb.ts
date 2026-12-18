import { MongoClient, Db } from 'mongodb'

if (!process.env.MONGODB_URI) {
  throw new Error('Invalid/Missing environment variable: "MONGODB_URI"')
}

const uri = process.env.MONGODB_URI
const options = { serverSelectionTimeoutMS: 10000 }

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined
}

async function conectar(): Promise<MongoClient> {
  const client = new MongoClient(uri, options)
  try {
    return await client.connect()
  } catch (error) {
    global._mongoClientPromise = undefined
    await client.close().catch(() => undefined)
    throw error
  }
}

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  global._mongoClientPromise ??= conectar()
  const client = await global._mongoClientPromise
  const db = client.db(process.env.MONGODB_DB || 'cipe_instrucao')
  return { client, db }
}

import { MongoClient } from 'mongodb'

const MONGODB_URI = process.env.MONGODB_URI
if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI não configurado no .env.local')
  process.exit(1)
}

const DB_NAME = process.env.MONGODB_DB || 'cipe_instrucao'

const INDEXES = {
  users: [{ key: { matricula: 1 }, options: { unique: true } }],
  policiais: [
    { key: { matricula: 1 }, options: { unique: true } },
    { key: { nomeGuerra: 1 } },
    { key: { situacao: 1, arquivado: 1 } },
    { key: { 'ultimaAvaliacaoFisica.data': 1 } },
    { key: { cursosInteresse: 1 } },
  ],
  avaliacoes_fisicas: [{ key: { policialId: 1, data: -1 } }],
  cursos: [{ key: { nome: 1 } }],
  cursos_interesse: [{ key: { ativo: 1, nome: 1 } }],
  turmas: [
    { key: { cursoId: 1, codigo: 1 }, options: { unique: true } },
    { key: { dataInicio: -1 } },
  ],
  participacoes: [
    { key: { turmaId: 1, policialId: 1 }, options: { unique: true } },
    { key: { policialId: 1 } },
    { key: { cursoId: 1, validoAte: 1 } },
  ],
  pre_cadastros: [
    { key: { 'dados.matricula': 1 }, options: { unique: true } },
    { key: { ipHash: 1, createdAt: -1 } },
  ],
  consultas_cadastro: [
    { key: { at: 1 }, options: { expireAfterSeconds: 3600 } },
    { key: { ipHash: 1, at: -1 } },
  ],
  audit_logs: [{ key: { entity: 1, entityId: 1, at: -1 } }],
}

async function createIndexes() {
  const client = new MongoClient(MONGODB_URI)
  try {
    await client.connect()
    const db = client.db(DB_NAME)
    console.log(`✅ Conectado ao banco "${DB_NAME}"`)
    for (const [collection, indexes] of Object.entries(INDEXES)) {
      for (const { key, options } of indexes) {
        const name = await db.collection(collection).createIndex(key, options ?? {})
        console.log(`   ${collection}: ${name}`)
      }
    }
    console.log('✅ Índices garantidos')
  } catch (error) {
    console.error('❌ Erro ao criar índices:', error)
    process.exit(1)
  } finally {
    await client.close()
  }
}

createIndexes()

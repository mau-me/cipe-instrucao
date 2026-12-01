import { MongoClient } from 'mongodb'

const MONGODB_URI = process.env.MONGODB_URI
if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI não configurado no .env.local')
  process.exit(1)
}

const DB_NAME = process.env.MONGODB_DB || 'cipe_instrucao'
const POR = 'carga'
const PATENTES = new Set(['SD', 'CB', 'SGT', 'ST', 'ASP', 'TEN', 'CAP', 'MAJ', 'TEN CEL', 'CEL'])

async function normalizarCarga() {
  const client = new MongoClient(MONGODB_URI)
  try {
    await client.connect()
    const db = client.db(DB_NAME)
    const policiais = db.collection('policiais')
    console.log(`✅ Conectado ao banco "${DB_NAME}"`)

    const docs = await policiais.find({ createdAt: { $exists: false } }).toArray()
    if (docs.length === 0) {
      console.log('Nenhuma ficha da carga para normalizar.')
      return
    }

    const now = new Date()
    const patentesInvalidas = []
    const semNome = []
    for (const doc of docs) {
      const matricula = String(doc.matricula ?? '').toUpperCase().replace(/\s+/g, '')
      const nomeCompleto = String(doc.nomeCompleto ?? '').trim()
      const patente = String(doc.patente ?? '').trim().toUpperCase()
      if (!PATENTES.has(patente)) patentesInvalidas.push(`${matricula} (${doc.patente ?? 'vazia'})`)
      if (!nomeCompleto) semNome.push(matricula)
      await policiais.updateOne(
        { _id: doc._id },
        {
          $set: {
            matricula,
            nomeCompleto,
            patente,
            situacao: 'ativo',
            arquivado: false,
            contato: {},
            contatosEmergencia: [],
            formacao: {},
            saude: {},
            habilitacoes: { armamentos: [] },
            cursosExternos: [],
            cursosInteresse: [],
            cadastroPendente: true,
            createdAt: now,
            createdBy: POR,
            updatedAt: now,
            updatedBy: POR,
          },
        }
      )
    }

    console.log(`✅ ${docs.length} ficha(s) normalizada(s)`)
    if (patentesInvalidas.length) {
      console.log(`⚠️  Patente fora da lista (${[...PATENTES].join(', ')}). Corrija no banco:`)
      for (const item of patentesInvalidas) console.log(`   ${item}`)
    }
    if (semNome.length) {
      console.log('⚠️  Sem nome completo:')
      for (const item of semNome) console.log(`   ${item}`)
    }
  } catch (error) {
    console.error('❌ Erro ao normalizar a carga:', error)
    process.exit(1)
  } finally {
    await client.close()
  }
}

normalizarCarga()

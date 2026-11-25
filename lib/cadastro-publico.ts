import { randomBytes, timingSafeEqual } from 'crypto'
import { connectToDatabase } from '@/lib/mongodb'
import { getCadastroPublicoConfig } from '@/lib/config'
import type { CursoInteresseDoc } from '@/lib/domain'
import type { CursoInteresseOpcao } from '@/actions/curso-interesse-actions'

export function gerarCodigoCadastro() {
  return randomBytes(18).toString('base64url')
}

export function mesmoCodigo(informado: string, esperado: string | undefined) {
  if (!esperado) return false
  const a = Buffer.from(informado)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function abrirCadastroPublico(codigo: string): Promise<{ cursosInteresse: CursoInteresseOpcao[] } | null> {
  const { db } = await connectToDatabase()
  const config = await getCadastroPublicoConfig(db)
  if (!config.ativo || !mesmoCodigo(codigo, config.codigo)) return null
  const cursos = await db
    .collection<CursoInteresseDoc>('cursos_interesse')
    .find({ ativo: true }, { projection: { nome: 1, sigla: 1, instituicao: 1, ativo: 1 } })
    .sort({ nome: 1 })
    .limit(1000)
    .toArray()
  return {
    cursosInteresse: cursos.map((curso) => ({
      _id: curso._id.toString(),
      nome: curso.nome,
      sigla: curso.sigla,
      instituicao: curso.instituicao,
      ativo: true,
    })),
  }
}

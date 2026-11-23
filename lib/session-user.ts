import { redirect } from 'next/navigation'
import { getSession } from '@/lib/jwt'
import { findUserById } from '@/lib/auth'

export async function getCurrentUserData() {
  const session = await getSession()
  if (!session || session.purpose === 'setup') redirect('/login')

  const user = await findUserById(session.sub)
  if (!user || !user.isActive) redirect('/login')

  return {
    id: user._id.toString(),
    matricula: user.matricula,
    nome: user.nome,
    patente: user.patente,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    primeiroAcesso: user.primeiroAcesso,
    resetRequested: user.resetRequested,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString(),
  }
}

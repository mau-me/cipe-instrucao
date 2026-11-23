import { requireAdmin } from '@/lib/jwt'
import { listUsers } from '@/lib/auth'
import { PageHeader } from '@/components/app/PageHeader'
import { UserManagementClient } from '@/components/app/UserManagementClient'
import type { UserRow } from '@/components/app/UserTable'

export default async function UsuariosPage() {
  await requireAdmin()
  const { users } = await listUsers('', 1, 100)
  const initialUsers: UserRow[] = users.map((u) => ({
    _id: u._id,
    matricula: u.matricula,
    nome: u.nome,
    patente: u.patente,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    primeiroAcesso: u.primeiroAcesso,
    resetRequested: u.resetRequested,
  }))

  return (
    <div className="mx-auto max-w-4xl space-y-5 py-2">
      <PageHeader title="Usuários" description="Acesso da coordenação de instrução ao sistema" />
      <UserManagementClient initialUsers={initialUsers} />
    </div>
  )
}

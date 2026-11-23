import { redirect } from 'next/navigation'
import { getCurrentUserData } from '@/lib/session-user'
import { isAdmin } from '@/lib/roles'

export default async function ConfiguracoesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUserData()
  if (!isAdmin(user.role)) redirect('/')
  return children
}

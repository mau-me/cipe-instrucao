import { MainLayoutClient } from '@/components/app/MainLayoutClient'
import { getCurrentUserData } from '@/lib/session-user'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUserData()
  return <MainLayoutClient user={user}>{children}</MainLayoutClient>
}

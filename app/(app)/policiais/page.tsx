import { listSugestoesAction } from '@/actions/policial-actions'
import { PoliciaisListClient } from '@/components/app/policiais/PoliciaisListClient'

export default async function PoliciaisPage() {
  const { pelotoes } = await listSugestoesAction()
  return <PoliciaisListClient pelotoes={pelotoes} />
}

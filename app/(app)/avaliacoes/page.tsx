import { listPoliciaisAction } from '@/actions/policial-actions'
import { getTafConfigAction } from '@/actions/config-actions'
import { AplicacaoTafClient } from '@/components/app/avaliacoes/AplicacaoTafClient'

export default async function AvaliacoesPage() {
  const [res, config] = await Promise.all([listPoliciaisAction(), getTafConfigAction()])
  return <AplicacaoTafClient policiais={'error' in res ? [] : res.policiais} indices={config.indices} />
}

import { getTafConfigAction } from '@/actions/config-actions'
import { PageHeader } from '@/components/app/PageHeader'
import { TafConfigForm } from '@/components/app/configuracoes/TafConfigForm'

export default async function ConfiguracoesPage() {
  const config = await getTafConfigAction()
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader title="Configurações do TAF" description="Validade da avaliação física e índices avaliados" />
      <TafConfigForm config={config} />
    </div>
  )
}

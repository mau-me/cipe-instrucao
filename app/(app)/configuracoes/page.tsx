import { getCadastroPublicoConfigAction, getTafConfigAction } from '@/actions/config-actions'
import { PageHeader } from '@/components/app/PageHeader'
import { TafConfigForm } from '@/components/app/configuracoes/TafConfigForm'
import { CadastroPublicoForm } from '@/components/app/configuracoes/CadastroPublicoForm'

export default async function ConfiguracoesPage() {
  const [config, cadastro] = await Promise.all([getTafConfigAction(), getCadastroPublicoConfigAction()])
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader title="Configurações" description="Link de cadastro das fichas e parâmetros do TAF" />
      <CadastroPublicoForm config={cadastro} />
      <TafConfigForm config={config} />
    </div>
  )
}

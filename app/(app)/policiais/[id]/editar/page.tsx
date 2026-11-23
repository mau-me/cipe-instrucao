import { notFound } from 'next/navigation'
import { getPolicialAction, listSugestoesAction } from '@/actions/policial-actions'
import { PageHeader } from '@/components/app/PageHeader'
import { PolicialForm } from '@/components/app/policiais/PolicialForm'

export default async function EditarPolicialPage({ params }: { params: { id: string } }) {
  const [res, sugestoes] = await Promise.all([getPolicialAction(params.id), listSugestoesAction()])
  if ('error' in res) notFound()
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader
        title="Editar ficha"
        description={`${res.policial.patente} ${res.policial.nomeGuerra} · ${res.policial.matricula}`}
      />
      <PolicialForm policial={res.policial} sugestoes={sugestoes} />
    </div>
  )
}

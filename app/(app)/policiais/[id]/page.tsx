import { notFound } from 'next/navigation'
import { getPolicialAction } from '@/actions/policial-actions'
import { PolicialFicha } from '@/components/app/policiais/PolicialFicha'

export default async function PolicialPage({ params }: { params: { id: string } }) {
  const res = await getPolicialAction(params.id)
  if ('error' in res) notFound()
  return <PolicialFicha policial={res.policial} taf={res.taf} tafValidadeMeses={res.tafValidadeMeses} />
}

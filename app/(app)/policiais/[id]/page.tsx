import { notFound } from 'next/navigation'
import { getPolicialAction } from '@/actions/policial-actions'
import { listParticipacoesPolicialAction } from '@/actions/turma-actions'
import { listAvaliacoesAction } from '@/actions/avaliacao-actions'
import { getTafConfigAction } from '@/actions/config-actions'
import { listCursosInteresseOpcoesAction } from '@/actions/curso-interesse-actions'
import { PolicialFicha } from '@/components/app/policiais/PolicialFicha'

export default async function PolicialPage({ params }: { params: { id: string } }) {
  const [res, participacoes, avaliacoes, config, cursosInteresse] = await Promise.all([
    getPolicialAction(params.id),
    listParticipacoesPolicialAction(params.id),
    listAvaliacoesAction(params.id),
    getTafConfigAction(),
    listCursosInteresseOpcoesAction(),
  ])
  if ('error' in res) notFound()
  return (
    <PolicialFicha
      policial={res.policial}
      taf={res.taf}
      tafValidadeMeses={res.tafValidadeMeses}
      participacoes={participacoes}
      avaliacoes={avaliacoes}
      tafIndices={config.indices}
      cursosInteresse={cursosInteresse}
    />
  )
}

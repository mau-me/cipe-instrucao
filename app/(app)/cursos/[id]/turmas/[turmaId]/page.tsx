import { notFound } from 'next/navigation'
import { getTurmaAction, listPoliciaisOpcoesAction } from '@/actions/turma-actions'
import { TurmaDetalhe } from '@/components/app/cursos/TurmaDetalhe'

export default async function TurmaPage({ params }: { params: { id: string; turmaId: string } }) {
  const [res, policiais] = await Promise.all([
    getTurmaAction(params.id, params.turmaId),
    listPoliciaisOpcoesAction(),
  ])
  if ('error' in res) notFound()
  return <TurmaDetalhe curso={res.curso} turma={res.turma} participantes={res.participantes} policiais={policiais} />
}

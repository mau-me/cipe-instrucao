import { notFound } from 'next/navigation'
import { getCursoAction } from '@/actions/curso-actions'
import { CursoDetalhe } from '@/components/app/cursos/CursoDetalhe'

export default async function CursoPage({ params }: { params: { id: string } }) {
  const res = await getCursoAction(params.id)
  if ('error' in res) notFound()
  return <CursoDetalhe curso={res.curso} turmas={res.turmas} indicadores={res.indicadores} />
}

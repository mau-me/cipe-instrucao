import { notFound, redirect } from 'next/navigation'
import { getCursoAction } from '@/actions/curso-actions'
import { listPoliciaisOpcoesAction, sugerirCodigoTurmaAction } from '@/actions/turma-actions'
import { PageHeader } from '@/components/app/PageHeader'
import { TurmaForm } from '@/components/app/cursos/TurmaForm'

export default async function NovaTurmaPage({ params }: { params: { id: string } }) {
  const [res, codigo, policiais] = await Promise.all([
    getCursoAction(params.id),
    sugerirCodigoTurmaAction(params.id),
    listPoliciaisOpcoesAction(),
  ])
  if ('error' in res) notFound()
  if (!res.curso.ativo) redirect(`/cursos/${params.id}`)
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader title="Nova turma" description={res.curso.sigla ? `${res.curso.sigla} · ${res.curso.nome}` : res.curso.nome} />
      <TurmaForm
        cursoId={params.id}
        cargaHorariaPadrao={res.curso.cargaHorariaPadrao}
        codigoSugerido={codigo}
        policiais={policiais}
      />
    </div>
  )
}

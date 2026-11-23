import { notFound } from 'next/navigation'
import { getTurmaAction, listPoliciaisOpcoesAction } from '@/actions/turma-actions'
import { PageHeader } from '@/components/app/PageHeader'
import { TurmaForm } from '@/components/app/cursos/TurmaForm'

export default async function EditarTurmaPage({ params }: { params: { id: string; turmaId: string } }) {
  const [res, policiais] = await Promise.all([
    getTurmaAction(params.id, params.turmaId),
    listPoliciaisOpcoesAction(),
  ])
  if ('error' in res) notFound()
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader
        title={`Editar turma ${res.turma.codigo}`}
        description={res.curso.sigla ? `${res.curso.sigla} · ${res.curso.nome}` : res.curso.nome}
      />
      <TurmaForm
        cursoId={params.id}
        cargaHorariaPadrao={res.curso.cargaHorariaPadrao}
        turma={res.turma}
        policiais={policiais}
      />
    </div>
  )
}

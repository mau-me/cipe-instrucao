import { notFound } from 'next/navigation'
import { getCursoAction } from '@/actions/curso-actions'
import { PageHeader } from '@/components/app/PageHeader'
import { CursoForm } from '@/components/app/cursos/CursoForm'

export default async function EditarCursoPage({ params }: { params: { id: string } }) {
  const res = await getCursoAction(params.id)
  if ('error' in res) notFound()
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader title="Editar curso" description={res.curso.nome} />
      <CursoForm curso={res.curso} />
    </div>
  )
}

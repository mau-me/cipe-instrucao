import { PageHeader } from '@/components/app/PageHeader'
import { CursoForm } from '@/components/app/cursos/CursoForm'

export default function NovoCursoPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader title="Novo curso" description="Cadastre um curso ou instrução no catálogo" />
      <CursoForm />
    </div>
  )
}

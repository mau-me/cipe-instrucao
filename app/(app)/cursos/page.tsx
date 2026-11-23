import { GraduationCap } from 'lucide-react'
import { PageHeader } from '@/components/app/PageHeader'
import { EmptyState } from '@/components/app/EmptyState'

export default function CursosPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader title="Cursos e instruções" description="Capacitações ministradas pela CIPE" />
      <EmptyState
        icon={GraduationCap}
        title="Nenhum curso cadastrado"
        description="O catálogo de cursos e turmas será implementado na fase 2 (ver docs/ESPECIFICACAO.md, seção 6.2)."
      />
    </div>
  )
}

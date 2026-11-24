import { listSugestoesAction } from '@/actions/policial-actions'
import { listCursosInteresseOpcoesAction } from '@/actions/curso-interesse-actions'
import { PageHeader } from '@/components/app/PageHeader'
import { PolicialForm } from '@/components/app/policiais/PolicialForm'

export default async function NovoPolicialPage() {
  const [sugestoes, cursosInteresse] = await Promise.all([listSugestoesAction(), listCursosInteresseOpcoesAction()])
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader title="Nova ficha" description="Cadastre os dados do policial" />
      <PolicialForm sugestoes={sugestoes} cursosInteresseOpcoes={cursosInteresse} />
    </div>
  )
}

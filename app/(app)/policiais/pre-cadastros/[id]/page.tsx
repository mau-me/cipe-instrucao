import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/app/PageHeader'
import { PolicialForm } from '@/components/app/policiais/PolicialForm'
import { RejeitarPreCadastro } from '@/components/app/pre-cadastros/RejeitarPreCadastro'
import { AlteracoesCadastro } from '@/components/app/pre-cadastros/AlteracoesCadastro'
import { getPreCadastroAction } from '@/actions/pre-cadastro-actions'
import { listSugestoesAction } from '@/actions/policial-actions'
import { listCursosInteresseOpcoesAction } from '@/actions/curso-interesse-actions'
import { formatDate } from '@/lib/format'

export default async function RevisarPreCadastroPage({ params }: { params: { id: string } }) {
  const [res, sugestoes, cursosInteresse] = await Promise.all([
    getPreCadastroAction(params.id),
    listSugestoesAction(),
    listCursosInteresseOpcoesAction(),
  ])
  if ('error' in res) notFound()
  const { preCadastro } = res
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <Link
        href="/policiais/pre-cadastros"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Pré-cadastros
      </Link>
      <PageHeader
        title={preCadastro.atualizacao ? 'Revisar atualização' : 'Revisar pré-cadastro'}
        description={`${preCadastro.ficha.patente} ${preCadastro.ficha.nomeGuerra} · enviado em ${formatDate(preCadastro.createdAt)}`}
        action={
          <RejeitarPreCadastro
            id={preCadastro._id}
            nomeGuerra={preCadastro.ficha.nomeGuerra}
            atualizacao={!!preCadastro.atualizacao}
          />
        }
      />
      {preCadastro.atualizacao && (
        <AlteracoesCadastro
          alteracoes={preCadastro.atualizacao.alteracoes}
          fotoEnviada={preCadastro.atualizacao.fotoEnviada}
        />
      )}
      <PolicialForm
        policial={preCadastro.ficha}
        sugestoes={sugestoes}
        cursosInteresseOpcoes={cursosInteresse}
        variante={{ tipo: 'aprovacao', preCadastroId: preCadastro._id, atualizacao: preCadastro.atualizacao }}
      />
    </div>
  )
}

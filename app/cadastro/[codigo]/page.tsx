import type { Metadata } from 'next'
import { LinkIcon, ShieldCheck } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { PolicialForm } from '@/components/app/policiais/PolicialForm'
import { abrirCadastroPublico } from '@/lib/cadastro-publico'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Ficha do policial · Instrução CIPE',
  robots: { index: false, follow: false },
}

const SEM_SUGESTOES = { pelotoes: [], funcoes: [], armamentos: [] }

export default async function CadastroPublicoPage({ params }: { params: { codigo: string } }) {
  const cadastro = await abrirCadastroPublico(params.codigo)

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 pb-8">
      <header className="space-y-2 text-center">
        <div className="faixa-marpat -mx-4 flex h-36 items-end justify-center rounded-b-2xl sm:mx-0">
          <img
            src="/brasao_cipe_polo_sem_fundo.png"
            alt="Brasão da CIPE Polo Industrial"
            className="size-24 translate-y-8 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.35)]"
          />
        </div>
        <h1 className="pt-8 text-[1.75rem] font-bold leading-8 tracking-tight">Ficha do policial</h1>
        <p className="text-muted-foreground">Coordenação de Instrução da CIPE Polo Industrial</p>
      </header>

      {cadastro ? (
        <>
          <Card>
            <CardContent className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="text-sm text-muted-foreground">
                Preencha seus dados para a ficha de instrução. Eles serão revisados pela coordenação antes de entrar no
                sistema e usados só para fins de instrução. Campos de saúde são opcionais e tratados como dado sensível.
              </p>
            </CardContent>
          </Card>
          <PolicialForm
            sugestoes={SEM_SUGESTOES}
            cursosInteresseOpcoes={cadastro.cursosInteresse}
            variante={{ tipo: 'publico', codigo: params.codigo }}
          />
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <LinkIcon className="h-10 w-10 text-muted-foreground" />
            <p className="font-heading text-lg font-semibold">Link indisponível</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Este link de cadastro não está ativo. Procure a Coordenação de Instrução para receber o link atual.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

import Link from 'next/link'
import { AlertTriangle, CalendarClock, ChevronRight, ClipboardCheck, GraduationCap, Inbox, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/app/PageHeader'
import { StatusTurmaBadge } from '@/components/app/cursos/CursoBadges'
import { getIndicadoresAction, type TurmaPainel } from '@/actions/painel-actions'
import { contarPreCadastrosAction } from '@/actions/pre-cadastro-actions'
import { SITUACAO_OPTIONS } from '@/lib/domain'
import { formatDate, optionLabel } from '@/lib/format'
import { VALIDADE_DIAS_ALERTA } from '@/lib/validade'
import { cn } from '@/lib/utils'

function Numero({
  href,
  valor,
  rotulo,
  detalhe,
  alerta,
}: {
  href: string
  valor: number
  rotulo: string
  detalhe?: string
  alerta?: boolean
}) {
  const destacar = alerta && valor > 0
  return (
    <Link
      href={href}
      className={cn(
        'flex flex-col gap-0.5 rounded-xl border bg-card p-4 outline-none transition-colors hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50',
        destacar && 'border-warning/40'
      )}
    >
      <span className="flex items-center gap-1.5">
        <span className={cn('font-heading text-4xl font-bold leading-none tabular-nums', destacar && 'text-warning')}>
          {valor}
        </span>
        {destacar && <AlertTriangle className="h-4 w-4 text-warning" aria-label="Atenção" />}
      </span>
      <span className="text-sm font-medium">{rotulo}</span>
      {detalhe && <span className="text-xs text-muted-foreground">{detalhe}</span>}
    </Link>
  )
}

function ListaTurmas({ turmas, vazio }: { turmas: TurmaPainel[]; vazio: string }) {
  if (turmas.length === 0) return <p className="text-sm text-muted-foreground">{vazio}</p>
  return (
    <ul className="divide-y">
      {turmas.map((turma) => (
        <li key={turma._id}>
          <Link
            href={`/cursos/${turma.cursoId}/turmas/${turma._id}`}
            className="flex items-center justify-between gap-3 py-2.5 outline-none hover:text-primary focus-visible:underline"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">
                {turma.cursoNome} · Turma {turma.codigo}
              </span>
              <span className="text-sm text-muted-foreground">
                {turma.status === 'em_andamento' && turma.dataFim
                  ? `Até ${formatDate(turma.dataFim)}`
                  : `Começa em ${formatDate(turma.dataInicio)}`}
                {` · ${turma.participantes} ${turma.participantes === 1 ? 'participante' : 'participantes'}`}
              </span>
            </span>
            <StatusTurmaBadge status={turma.status} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default async function PainelPage() {
  const [dados, preCadastros] = await Promise.all([getIndicadoresAction(), contarPreCadastrosAction()])

  if ('error' in dados) {
    return (
      <div className="mx-auto max-w-5xl space-y-5 py-2">
        <PageHeader title="Painel" description="Coordenação de Instrução da CIPE Polo Industrial" />
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Não foi possível carregar os indicadores. Recarregue a página.
          </CardContent>
        </Card>
      </div>
    )
  }

  const { efetivo, taf, reciclagem, turmas, cobertura } = dados
  const semEfetivo = efetivo.ativos === 0 && efetivo.foraDeServico === 0

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2">
      <PageHeader
        title="Painel"
        description="Coordenação de Instrução da CIPE Polo Industrial"
        action={
          <Button render={<Link href="/avaliacoes" />} variant="outline">
            <ClipboardCheck className="h-4 w-4" />
            Aplicar TAF
          </Button>
        }
      />

      {preCadastros > 0 && (
        <Link
          href="/policiais/pre-cadastros"
          className="flex min-h-14 items-center gap-3 rounded-xl border border-brand/30 bg-card p-4 outline-none transition-colors hover:border-brand/60 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Inbox className="h-5 w-5 shrink-0 text-brand" />
          <span className="flex-1">
            <span className="font-heading text-xl font-bold tabular-nums">{preCadastros}</span>{' '}
            <span className="font-medium">
              {preCadastros === 1 ? 'pré-cadastro aguardando revisão' : 'pré-cadastros aguardando revisão'}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      )}

      {semEfetivo ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Users className="h-10 w-10 text-muted-foreground" />
            <p className="font-heading text-lg font-semibold">Nenhuma ficha cadastrada</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Os indicadores aparecem assim que o efetivo estiver cadastrado.
            </p>
            <Button render={<Link href="/policiais/novo" />}>Cadastrar a primeira ficha</Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <section aria-labelledby="titulo-efetivo" className="space-y-2">
            <h2 id="titulo-efetivo" className="font-heading text-lg font-semibold">Efetivo e avaliação física</h2>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              <Numero
                href="/policiais?situacao=ativo"
                valor={efetivo.ativos}
                rotulo="no efetivo ativo"
              />
              <Numero
                href="/policiais"
                valor={efetivo.foraDeServico}
                rotulo="afastados ou fora do serviço"
                detalhe={
                  efetivo.porSituacao.length
                    ? efetivo.porSituacao
                        .slice(0, 3)
                        .map((item) => `${item.total} ${optionLabel(SITUACAO_OPTIONS, item.situacao).toLowerCase()}`)
                        .join(', ')
                    : undefined
                }
              />
              <Numero
                href="/policiais?situacao=ativo&taf=vencido"
                valor={taf.vencido}
                rotulo="com TAF vencido"
                detalhe={`Validade de ${taf.validadeMeses} meses`}
                alerta
              />
              <Numero
                href="/policiais?situacao=ativo&taf=sem_registro"
                valor={taf.semRegistro}
                rotulo="sem TAF registrado"
                detalhe={`${taf.emDia} em dia`}
                alerta
              />
            </div>
          </section>

          <section aria-labelledby="titulo-reciclagem" className="space-y-2">
            <h2 id="titulo-reciclagem" className="font-heading text-lg font-semibold">Reciclagem das capacitações</h2>
            <div className="grid gap-2 lg:grid-cols-[1fr_1fr_2fr]">
              <Numero
                href="/policiais?situacao=ativo&reciclagem=vencida"
                valor={reciclagem.policiaisVencidos}
                rotulo="com reciclagem vencida"
                alerta
              />
              <Numero
                href="/policiais?situacao=ativo&reciclagem=vencendo"
                valor={reciclagem.policiaisVencendo}
                rotulo={`vencem em ${VALIDADE_DIAS_ALERTA} dias`}
                alerta
              />
              <Card size="sm">
                <CardContent>
                  {reciclagem.cursos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhuma capacitação vencida ou perto de vencer no efetivo ativo.
                    </p>
                  ) : (
                    <table className="w-full text-sm">
                      <caption className="sr-only">Capacitações vencidas ou vencendo por curso</caption>
                      <thead>
                        <tr className="text-left text-xs text-muted-foreground">
                          <th className="pb-1 font-medium">Curso</th>
                          <th className="pb-1 text-right font-medium">Vencidas</th>
                          <th className="pb-1 text-right font-medium">Vencendo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reciclagem.cursos.map((curso) => (
                          <tr key={curso.cursoId} className="border-t">
                            <td className="py-1.5">
                              <Link href={`/cursos/${curso.cursoId}`} className="hover:underline">
                                {curso.nome}
                              </Link>
                            </td>
                            <td className="py-1.5 text-right tabular-nums">{curso.vencidos}</td>
                            <td className="py-1.5 text-right tabular-nums">{curso.vencendo}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </CardContent>
              </Card>
            </div>
          </section>
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              Turmas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-muted-foreground">Em andamento</h3>
              <ListaTurmas turmas={turmas.emAndamento} vazio="Nenhuma turma em andamento." />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-muted-foreground">Próximas</h3>
              <ListaTurmas turmas={turmas.proximas} vazio="Nenhuma turma planejada." />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" />
              Cobertura por área
            </CardTitle>
            <p className="text-sm text-muted-foreground">Parte do efetivo ativo com capacitação válida em cada área</p>
          </CardHeader>
          <CardContent>
            {cobertura.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Cadastre cursos no catálogo para acompanhar a cobertura de cada área.
              </p>
            ) : (
              <ul className="space-y-3">
                {cobertura.map((item) => (
                  <li key={item.area}>
                    <Link
                      href={`/cursos?area=${item.area}`}
                      className="block space-y-1 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      title={`${item.validos} de ${efetivo.ativos} policiais ativos`}
                    >
                      <span className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium hover:underline">{item.rotulo}</span>
                        <span className="tabular-nums text-muted-foreground">
                          <span className="font-semibold text-foreground">{item.percentual}%</span> · {item.validos} de{' '}
                          {efetivo.ativos}
                        </span>
                      </span>
                      <span
                        className="block h-2 overflow-hidden rounded-full bg-muted"
                        role="meter"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={item.percentual}
                        aria-label={`Cobertura em ${item.rotulo}`}
                      >
                        <span
                          className="block h-full rounded-full bg-primary"
                          style={{ width: `${Math.min(item.percentual, 100)}%` }}
                        />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

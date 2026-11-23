import Link from 'next/link'
import { ArrowLeft, CalendarPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CursoAcoes } from './CursoAcoes'
import { InativoBadge, StatusTurmaBadge, TipoBadge } from './CursoBadges'
import type { CursoIndicadores, CursoPlain, TurmaResumo } from '@/actions/curso-actions'
import { AREA_OPTIONS } from '@/lib/domain'
import { formatDate, optionLabel } from '@/lib/format'
import { VALIDADE_DIAS_ALERTA } from '@/lib/validade'

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-base">{value || '—'}</dd>
    </div>
  )
}

function Indicador({ valor, rotulo, alerta }: { valor: number; rotulo: string; alerta?: boolean }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className={`font-heading text-3xl font-bold tabular-nums ${alerta && valor > 0 ? 'text-warning' : ''}`}>{valor}</p>
      <p className="text-sm text-muted-foreground">{rotulo}</p>
    </div>
  )
}

function periodo(turma: TurmaResumo) {
  if (!turma.dataFim || turma.dataFim === turma.dataInicio) return formatDate(turma.dataInicio)
  return `${formatDate(turma.dataInicio)} a ${formatDate(turma.dataFim)}`
}

interface CursoDetalheProps {
  curso: CursoPlain
  turmas: TurmaResumo[]
  indicadores: CursoIndicadores
}

export function CursoDetalhe({ curso, turmas, indicadores }: CursoDetalheProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <Link
        href="/cursos"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Cursos e instruções
      </Link>

      <Card>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            {curso.sigla && <p className="prefixo text-[2.5rem] leading-none">{curso.sigla}</p>}
            <h1 className="font-heading text-2xl font-bold leading-7">{curso.nome}</h1>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <TipoBadge tipo={curso.tipo} />
              {!curso.ativo && <InativoBadge />}
            </div>
          </div>
          <dl className="grid gap-4 sm:grid-cols-3">
            <Info label="Área" value={optionLabel(AREA_OPTIONS, curso.area)} />
            <Info label="Carga horária padrão" value={curso.cargaHorariaPadrao ? `${curso.cargaHorariaPadrao} h` : null} />
            <Info
              label="Reciclagem"
              value={curso.reciclagemMeses ? `A cada ${curso.reciclagemMeses} meses` : 'Não vence'}
            />
          </dl>
          {curso.ementa && (
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-muted-foreground">Ementa</p>
              <p className="whitespace-pre-line text-base">{curso.ementa}</p>
            </div>
          )}
          <CursoAcoes id={curso._id} nome={curso.nome} ativo={curso.ativo} temTurmas={turmas.length > 0} />
        </CardContent>
      </Card>

      <section className="space-y-2" aria-label="Concluintes">
        <div className={`grid gap-2 ${curso.reciclagemMeses ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2'}`}>
          <Indicador valor={indicadores.concluintes} rotulo={indicadores.concluintes === 1 ? 'policial concluiu' : 'policiais concluíram'} />
          {curso.reciclagemMeses ? (
            <>
              <Indicador valor={indicadores.validos} rotulo="com validade em dia" />
              <Indicador valor={indicadores.vencendo} rotulo={`vencem em ${VALIDADE_DIAS_ALERTA} dias`} alerta />
              <Indicador valor={indicadores.vencidos} rotulo="com reciclagem vencida" alerta />
            </>
          ) : null}
        </div>
        {indicadores.concluintes > 0 && (
          <Link
            href={`/policiais?curso=${curso._id}`}
            className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Ver quem concluiu
          </Link>
        )}
      </section>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>Turmas</CardTitle>
          {curso.ativo && (
            <Button render={<Link href={`/cursos/${curso._id}/turmas/nova`} />} size="sm">
              <CalendarPlus className="h-4 w-4" />
              Nova turma
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {turmas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {curso.ativo
                ? 'Nenhuma turma aberta. Abra a primeira para inscrever os policiais.'
                : 'Nenhuma turma registrada.'}
            </p>
          ) : (
            <ul className="divide-y">
              {turmas.map((turma) => (
                <li key={turma._id}>
                  <Link
                    href={`/cursos/${curso._id}/turmas/${turma._id}`}
                    className="flex items-center justify-between gap-3 py-3 outline-none hover:text-primary focus-visible:underline"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-heading text-lg font-semibold tabular-nums">Turma {turma.codigo}</p>
                      <p className="text-sm text-muted-foreground">
                        {periodo(turma)}
                        {turma.local ? ` · ${turma.local}` : ''}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {turma.participantes} {turma.participantes === 1 ? 'participante' : 'participantes'}
                        {turma.vagas ? ` de ${turma.vagas} vagas` : ''}
                        {turma.concluidos ? ` · ${turma.concluidos} concluíram` : ''}
                      </p>
                    </div>
                    <StatusTurmaBadge status={turma.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { StatusTurmaBadge } from './CursoBadges'
import { TurmaAcoes } from './TurmaAcoes'
import { ParticipantesEditor } from './ParticipantesEditor'
import type { CursoPlain } from '@/actions/curso-actions'
import type { ParticipanteItem, PolicialOpcao, TurmaPlain } from '@/actions/turma-actions'
import { formatDate } from '@/lib/format'

function Info({ label, value, className }: { label: string; value?: string | null; className?: string }) {
  return (
    <div className={`space-y-0.5 ${className ?? ''}`}>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-base">{value || '—'}</dd>
    </div>
  )
}

interface TurmaDetalheProps {
  curso: CursoPlain
  turma: TurmaPlain
  participantes: ParticipanteItem[]
  policiais: PolicialOpcao[]
}

export function TurmaDetalhe({ curso, turma, participantes, policiais }: TurmaDetalheProps) {
  const pendentes = participantes.filter((item) => item.status === 'inscrito' || item.status === 'cursando').length
  const periodo = turma.dataFim
    ? `${formatDate(turma.dataInicio)} a ${formatDate(turma.dataFim)}`
    : `Início em ${formatDate(turma.dataInicio)}`

  return (
    <div className="mx-auto max-w-4xl space-y-5 py-2">
      <Link
        href={`/cursos/${curso._id}`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {curso.sigla ?? curso.nome}
      </Link>

      <Card>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-muted-foreground">{curso.sigla ? `${curso.sigla} · ${curso.nome}` : curso.nome}</p>
            <h1 className="prefixo text-[2.5rem] leading-none tabular-nums">Turma {turma.codigo}</h1>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <StatusTurmaBadge status={turma.status} />
            </div>
          </div>
          <dl className="grid gap-4 sm:grid-cols-3">
            <Info label="Período" value={periodo} />
            <Info label="Local" value={turma.local} />
            <Info label="Carga horária" value={turma.cargaHoraria ? `${turma.cargaHoraria} h` : null} />
            <Info
              label="Instrutores"
              value={turma.instrutores.map((instrutor) => instrutor.nome).join(', ')}
              className="sm:col-span-3"
            />
            {turma.observacoes && <Info label="Observações" value={turma.observacoes} className="sm:col-span-3 whitespace-pre-line" />}
          </dl>
          <TurmaAcoes
            cursoId={curso._id}
            turmaId={turma._id}
            codigo={turma.codigo}
            status={turma.status}
            dataFim={turma.dataFim}
            pendentes={pendentes}
          />
        </CardContent>
      </Card>

      <ParticipantesEditor
        turmaId={turma._id}
        aceitaParticipantes={turma.status !== 'cancelada'}
        vagas={turma.vagas}
        participantes={participantes}
        policiais={policiais}
      />
    </div>
  )
}

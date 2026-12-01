'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Inbox, Loader2, Plus, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FieldSelect } from '@/components/app/FieldSelect'
import { PageHeader } from '@/components/app/PageHeader'
import { FotoPolicial } from './FotoPolicial'
import { ArquivadoBadge, FichaIncompletaBadge, ReciclagemBadge, SituacaoBadge, TafBadge } from './StatusBadges'
import { listPoliciaisAction, type PolicialListItem, type PoliciaisFiltros } from '@/actions/policial-actions'
import { SITUACAO_OPTIONS, type Situacao } from '@/lib/domain'
import type { TafStatus } from '@/lib/taf'
import { nomeExibicao } from '@/lib/format'

const TAF_FILTRO_OPTIONS = [
  { value: 'em_dia', label: 'TAF em dia' },
  { value: 'vencido', label: 'TAF vencido' },
  { value: 'sem_registro', label: 'Sem TAF' },
] as const

const RECICLAGEM_FILTRO_OPTIONS = [
  { value: 'vencida', label: 'Vencida' },
  { value: 'vencendo', label: 'Vencendo em 60 dias' },
] as const

type Reciclagem = 'vencida' | 'vencendo' | ''

export type FiltrosIniciais = {
  cursoId: string
  situacao: Situacao | ''
  taf: TafStatus | ''
  reciclagem: Reciclagem
}

interface PoliciaisListClientProps {
  pelotoes: string[]
  cursos: { value: string; label: string }[]
  iniciais: FiltrosIniciais
  preCadastrosPendentes: number
}

export function PoliciaisListClient({ pelotoes, cursos, iniciais, preCadastrosPendentes }: PoliciaisListClientProps) {
  const [q, setQ] = useState('')
  const [situacao, setSituacao] = useState<Situacao | ''>(iniciais.situacao)
  const [taf, setTaf] = useState<TafStatus | ''>(iniciais.taf)
  const [pelotao, setPelotao] = useState('')
  const [cursoId, setCursoId] = useState(iniciais.cursoId)
  const [reciclagem, setReciclagem] = useState<Reciclagem>(iniciais.reciclagem)
  const [arquivados, setArquivados] = useState(false)
  const [policiais, setPoliciais] = useState<PolicialListItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const filtros: PoliciaisFiltros = { q, situacao, taf, pelotao, cursoId, reciclagem, arquivados }
    const timer = setTimeout(() => {
      startTransition(async () => {
        const res = await listPoliciaisAction(filtros)
        if ('error' in res) {
          toast.error(res.error)
          return
        }
        setPoliciais(res.policiais)
        setLoaded(true)
      })
    }, q ? 300 : 0)
    return () => clearTimeout(timer)
  }, [q, situacao, taf, pelotao, cursoId, reciclagem, arquivados])

  const temFiltro = !!(q || situacao || taf || pelotao || cursoId || reciclagem || arquivados)

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2">
      <PageHeader
        title="Policiais"
        description="Fichas individuais do efetivo"
        action={
          <div className="flex flex-wrap gap-2">
            {preCadastrosPendentes > 0 && (
              <Button render={<Link href="/policiais/pre-cadastros" />} variant="outline">
                <Inbox className="h-4 w-4" />
                Pré-cadastros
                <Badge className="ml-0.5 tabular-nums">{preCadastrosPendentes}</Badge>
              </Button>
            )}
            <Button render={<Link href="/policiais/novo" />}>
              <Plus className="h-4 w-4" />
              Nova ficha
            </Button>
          </div>
        }
      />

      <Card size="sm">
        <CardContent className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Buscar por nome, nome de guerra ou matrícula"
              className="pl-9"
              aria-label="Buscar policial"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="filtro-situacao">Situação</Label>
              <FieldSelect
                id="filtro-situacao"
                value={situacao}
                onValueChange={(value) => setSituacao(value as Situacao | '')}
                options={SITUACAO_OPTIONS}
                emptyLabel="Todas"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filtro-taf">Avaliação física</Label>
              <FieldSelect
                id="filtro-taf"
                value={taf}
                onValueChange={(value) => setTaf(value as TafStatus | '')}
                options={TAF_FILTRO_OPTIONS}
                emptyLabel="Todas"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filtro-pelotao">Pelotão</Label>
              <Input
                id="filtro-pelotao"
                list="filtro-pelotao-sugestoes"
                value={pelotao}
                onChange={(event) => setPelotao(event.target.value)}
                placeholder="Todos"
              />
              <datalist id="filtro-pelotao-sugestoes">
                {pelotoes.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filtro-curso">Curso concluído</Label>
              <FieldSelect
                id="filtro-curso"
                value={cursoId}
                onValueChange={setCursoId}
                options={cursos}
                emptyLabel="Qualquer"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filtro-reciclagem">Reciclagem</Label>
              <FieldSelect
                id="filtro-reciclagem"
                value={reciclagem}
                onValueChange={(value) => setReciclagem(value as Reciclagem)}
                options={RECICLAGEM_FILTRO_OPTIONS}
                emptyLabel="Todas"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="filtro-arquivados" checked={arquivados} onCheckedChange={setArquivados} />
            <Label htmlFor="filtro-arquivados">Mostrar só fichas arquivadas</Label>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {loaded ? `${policiais.length} ${policiais.length === 1 ? 'ficha' : 'fichas'}` : 'Carregando fichas'}
        </span>
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-label="Atualizando" />}
      </div>

      {loaded && policiais.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Users className="h-10 w-10 text-muted-foreground" />
            <p className="font-heading text-lg font-semibold">
              {temFiltro ? 'Nenhuma ficha encontrada' : 'Nenhuma ficha cadastrada'}
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {temFiltro
                ? 'Ajuste a busca ou os filtros para ver outras fichas.'
                : 'Cadastre a primeira ficha para começar a acompanhar o efetivo.'}
            </p>
            {!temFiltro && (
              <Button render={<Link href="/policiais/novo" />}>
                <Plus className="h-4 w-4" />
                Cadastrar a primeira ficha
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="space-y-2 md:hidden">
            {policiais.map((policial) => (
              <li key={policial._id}>
                <Link
                  href={`/policiais/${policial._id}`}
                  className="flex items-center gap-3 rounded-xl border bg-card p-3 outline-none transition-colors hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <FotoPolicial fotoId={policial.fotoId} nome={nomeExibicao(policial)} className="size-14 text-lg" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate">
                      <span className="mr-1.5 text-sm font-semibold text-muted-foreground">{policial.patente}</span>
                      <span className="prefixo text-xl">{nomeExibicao(policial)}</span>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {policial.matricula}
                      {policial.pelotao ? ` · ${policial.pelotao}` : ''}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <SituacaoBadge situacao={policial.situacao} />
                      <TafBadge status={policial.taf} />
                      <ReciclagemBadge total={policial.reciclagensVencidas} />
                      {policial.cadastroPendente && <FichaIncompletaBadge />}
                      {policial.arquivado && <ArquivadoBadge />}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16" />
                  <TableHead>Policial</TableHead>
                  <TableHead>Matrícula</TableHead>
                  <TableHead>Pelotão</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Alertas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {policiais.map((policial) => (
                  <TableRow key={policial._id} className="relative">
                    <TableCell>
                      <FotoPolicial fotoId={policial.fotoId} nome={nomeExibicao(policial)} className="size-10 text-sm" />
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/policiais/${policial._id}`}
                        className="outline-none after:absolute after:inset-0 focus-visible:underline"
                      >
                        <span className="mr-1.5 text-sm font-semibold text-muted-foreground">{policial.patente}</span>
                        <span className="prefixo text-lg">{nomeExibicao(policial)}</span>
                      </Link>
                      <p className="text-xs text-muted-foreground">{policial.nomeCompleto}</p>
                    </TableCell>
                    <TableCell className="tabular-nums">{policial.matricula}</TableCell>
                    <TableCell>{policial.pelotao || '—'}</TableCell>
                    <TableCell>
                      <div className="flex gap-1.5">
                        <SituacaoBadge situacao={policial.situacao} />
                        {policial.cadastroPendente && <FichaIncompletaBadge />}
                        {policial.arquivado && <ArquivadoBadge />}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        <TafBadge status={policial.taf} />
                        <ReciclagemBadge total={policial.reciclagensVencidas} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  )
}

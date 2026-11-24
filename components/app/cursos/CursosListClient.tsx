'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { GraduationCap, Loader2, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent } from '@/components/ui/card'
import { FieldSelect } from '@/components/app/FieldSelect'
import { PageHeader } from '@/components/app/PageHeader'
import { InativoBadge, TipoBadge } from './CursoBadges'
import { CursosAbas } from './CursosAbas'
import { listCursosAction, type CursoListItem, type CursosFiltros } from '@/actions/curso-actions'
import { AREA_OPTIONS, TIPO_CAPACITACAO_OPTIONS, type Area, type TipoCapacitacao } from '@/lib/domain'
import { formatDate, optionLabel } from '@/lib/format'

function resumoCurso(curso: CursoListItem) {
  const partes = [optionLabel(AREA_OPTIONS, curso.area)]
  if (curso.cargaHorariaPadrao) partes.push(`${curso.cargaHorariaPadrao} h`)
  partes.push(curso.reciclagemMeses ? `Reciclagem a cada ${curso.reciclagemMeses} meses` : 'Não vence')
  return partes.join(' · ')
}

export function CursosListClient({ areaInicial = '' }: { areaInicial?: Area | '' }) {
  const [q, setQ] = useState('')
  const [tipo, setTipo] = useState<TipoCapacitacao | ''>('')
  const [area, setArea] = useState<Area | ''>(areaInicial)
  const [inativos, setInativos] = useState(false)
  const [cursos, setCursos] = useState<CursoListItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const filtros: CursosFiltros = { q, tipo, area, inativos }
    const timer = setTimeout(() => {
      startTransition(async () => {
        const res = await listCursosAction(filtros)
        if ('error' in res) {
          toast.error(res.error)
          return
        }
        setCursos(res.cursos)
        setLoaded(true)
      })
    }, q ? 300 : 0)
    return () => clearTimeout(timer)
  }, [q, tipo, area, inativos])

  const temFiltro = !!(q || tipo || area || inativos)

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2">
      <CursosAbas ativa="cipe" />
      <PageHeader
        title="Cursos e instruções"
        description="Capacitações ministradas pela CIPE"
        action={
          <Button render={<Link href="/cursos/novo" />}>
            <Plus className="h-4 w-4" />
            Novo curso
          </Button>
        }
      />

      <Card size="sm">
        <CardContent className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Buscar por nome ou sigla"
              className="pl-9"
              aria-label="Buscar curso"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="filtro-tipo">Tipo</Label>
              <FieldSelect
                id="filtro-tipo"
                value={tipo}
                onValueChange={(value) => setTipo(value as TipoCapacitacao | '')}
                options={TIPO_CAPACITACAO_OPTIONS}
                emptyLabel="Todos"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filtro-area">Área</Label>
              <FieldSelect
                id="filtro-area"
                value={area}
                onValueChange={(value) => setArea(value as Area | '')}
                options={AREA_OPTIONS}
                emptyLabel="Todas"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="filtro-inativos" checked={inativos} onCheckedChange={setInativos} />
            <Label htmlFor="filtro-inativos">Incluir cursos inativos</Label>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{loaded ? `${cursos.length} ${cursos.length === 1 ? 'curso' : 'cursos'}` : 'Carregando cursos'}</span>
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-label="Atualizando" />}
      </div>

      {loaded && cursos.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <GraduationCap className="h-10 w-10 text-muted-foreground" />
            <p className="font-heading text-lg font-semibold">
              {temFiltro ? 'Nenhum curso encontrado' : 'Nenhum curso cadastrado'}
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {temFiltro
                ? 'Ajuste a busca ou os filtros para ver outros cursos.'
                : 'Cadastre o primeiro curso ou instrução para abrir turmas e registrar quem concluiu.'}
            </p>
            {!temFiltro && (
              <Button render={<Link href="/cursos/novo" />}>
                <Plus className="h-4 w-4" />
                Cadastrar o primeiro curso
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {cursos.map((curso) => (
            <li key={curso._id}>
              <Link
                href={`/cursos/${curso._id}`}
                className="flex h-full flex-col gap-2 rounded-xl border bg-card p-4 outline-none transition-colors hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {curso.sigla && <p className="prefixo text-xl leading-6">{curso.sigla}</p>}
                    <p className="font-heading text-lg font-semibold leading-6">{curso.nome}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <TipoBadge tipo={curso.tipo} />
                    {!curso.ativo && <InativoBadge />}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{resumoCurso(curso)}</p>
                <p className="mt-auto text-sm">
                  {curso.turmas === 0
                    ? 'Nenhuma turma'
                    : `${curso.turmas} ${curso.turmas === 1 ? 'turma' : 'turmas'} · ${curso.concluintes} ${
                        curso.concluintes === 1 ? 'concluinte' : 'concluintes'
                      } · última em ${formatDate(curso.ultimaTurma)}`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

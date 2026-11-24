'use client'

import { useCallback, useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2, Plus, Search, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/app/PageHeader'
import { InativoBadge } from './CursoBadges'
import { CursosAbas } from './CursosAbas'
import { CursoInteresseDialog } from './CursoInteresseDialog'
import { listCursosInteresseAction, type CursoInteresseListItem } from '@/actions/curso-interesse-actions'

function normalizar(valor: string) {
  return valor.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function resumoDemanda(curso: CursoInteresseListItem) {
  if (curso.escolhas === 0) return 'Nenhum policial escolheu'
  const partes = [`${curso.escolhas} ${curso.escolhas === 1 ? 'policial escolheu' : 'policiais escolheram'}`]
  if (curso.primeiroLugar) partes.push(`${curso.primeiroLugar} em 1º lugar`)
  if (curso.posicaoMedia) partes.push(`posição média ${String(curso.posicaoMedia).replace('.', ',')}º`)
  return partes.join(' · ')
}

export function CursosInteresseListClient() {
  const [q, setQ] = useState('')
  const [inativos, setInativos] = useState(false)
  const [cursos, setCursos] = useState<CursoInteresseListItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [novoAberto, setNovoAberto] = useState(false)
  const [pending, startTransition] = useTransition()

  const carregar = useCallback(() => {
    startTransition(async () => {
      const res = await listCursosInteresseAction()
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      setCursos(res.cursos)
      setLoaded(true)
    })
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  const termo = normalizar(q.trim())
  const visiveis = cursos.filter(
    (curso) =>
      (inativos || curso.ativo) &&
      (!termo || normalizar(`${curso.sigla ?? ''} ${curso.nome} ${curso.instituicao}`).includes(termo))
  )
  const temFiltro = !!(q || inativos)

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2">
      <CursosAbas ativa="interesse" />
      <PageHeader
        title="Cursos de interesse"
        description="Cursos da PMBA e de outras instituições que os policiais querem fazer"
        action={
          <Button onClick={() => setNovoAberto(true)}>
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
              placeholder="Buscar por nome, sigla ou instituição"
              className="pl-9"
              aria-label="Buscar curso de interesse"
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch id="filtro-inativos-interesse" checked={inativos} onCheckedChange={setInativos} />
            <Label htmlFor="filtro-inativos-interesse">Incluir cursos inativos</Label>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{loaded ? `${visiveis.length} ${visiveis.length === 1 ? 'curso' : 'cursos'}` : 'Carregando cursos'}</span>
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-label="Atualizando" />}
      </div>

      {loaded && visiveis.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Target className="h-10 w-10 text-muted-foreground" />
            <p className="font-heading text-lg font-semibold">
              {temFiltro ? 'Nenhum curso encontrado' : 'Nenhum curso no catálogo'}
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {temFiltro
                ? 'Ajuste a busca para ver outros cursos.'
                : 'Cadastre cursos como PATAMO, COPES ou COR para os policiais escolherem e ranquearem na ficha.'}
            </p>
            {!temFiltro && (
              <Button onClick={() => setNovoAberto(true)}>
                <Plus className="h-4 w-4" />
                Cadastrar o primeiro curso
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {visiveis.map((curso) => (
            <li key={curso._id}>
              <Link
                href={`/cursos/interesse/${curso._id}`}
                className="flex h-full flex-col gap-2 rounded-xl border bg-card p-4 outline-none transition-colors hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {curso.sigla && <p className="prefixo text-xl leading-6">{curso.sigla}</p>}
                    <p className="font-heading text-lg font-semibold leading-6">{curso.nome}</p>
                    <p className="text-sm text-muted-foreground">{curso.instituicao}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="prefixo text-3xl leading-8 tabular-nums">{curso.escolhas}</span>
                    {!curso.ativo && <InativoBadge />}
                  </div>
                </div>
                <p className="mt-auto text-sm">{resumoDemanda(curso)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CursoInteresseDialog open={novoAberto} onOpenChange={setNovoAberto} onSalvo={carregar} />
    </div>
  )
}

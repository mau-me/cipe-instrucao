'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArchiveRestore, ArrowLeft, Loader2, Pencil, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { EmptyState } from '@/components/app/EmptyState'
import { SituacaoBadge } from '@/components/app/policiais/StatusBadges'
import { InativoBadge } from './CursoBadges'
import { CursoInteresseDialog } from './CursoInteresseDialog'
import {
  deleteOrDeactivateCursoInteresseAction,
  setCursoInteresseAtivoAction,
  type CursoInteresseOpcao,
  type InteressadoItem,
} from '@/actions/curso-interesse-actions'

interface CursoInteresseDetalheProps {
  curso: CursoInteresseOpcao
  interessados: InteressadoItem[]
}

export function CursoInteresseDetalhe({ curso, interessados }: CursoInteresseDetalheProps) {
  const router = useRouter()
  const [editar, setEditar] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [pending, startTransition] = useTransition()
  const temEscolhas = interessados.length > 0
  const primeiroLugar = interessados.filter((item) => item.posicao === 1).length

  const handleExcluir = () =>
    startTransition(async () => {
      const res = await deleteOrDeactivateCursoInteresseAction(curso._id)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      setConfirmar(false)
      if (res.resultado === 'excluido') {
        toast.success('Curso excluído')
        router.push('/cursos/interesse')
      } else {
        toast.success('Curso desativado')
      }
      router.refresh()
    })

  const handleReativar = () =>
    startTransition(async () => {
      const res = await setCursoInteresseAtivoAction(curso._id, true)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success('Curso reativado')
      router.refresh()
    })

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <Link
        href="/cursos/interesse"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Cursos de interesse
      </Link>

      <Card>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            {curso.sigla && <p className="prefixo text-[2.5rem] leading-10">{curso.sigla}</p>}
            <h1 className="font-heading text-2xl font-semibold leading-7">{curso.nome}</h1>
            <p className="text-muted-foreground">{curso.instituicao}</p>
            {!curso.ativo && (
              <div className="pt-1">
                <InativoBadge />
              </div>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border p-3">
              <dt className="text-xs font-medium text-muted-foreground">Policiais interessados</dt>
              <dd className="prefixo text-3xl tabular-nums">{interessados.length}</dd>
            </div>
            <div className="rounded-lg border p-3">
              <dt className="text-xs font-medium text-muted-foreground">Em 1º lugar</dt>
              <dd className="prefixo text-3xl tabular-nums">{primeiroLugar}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setEditar(true)} className="flex-1 sm:flex-none">
              <Pencil className="h-4 w-4" />
              Editar curso
            </Button>
            {curso.ativo ? (
              <Button variant="outline" onClick={() => setConfirmar(true)}>
                <Trash2 className="h-4 w-4 text-destructive" />
                {temEscolhas ? 'Desativar' : 'Excluir'}
              </Button>
            ) : (
              <Button variant="outline" onClick={handleReativar} disabled={pending}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArchiveRestore className="h-4 w-4" />}
                Reativar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {temEscolhas ? (
        <Card>
          <CardHeader>
            <CardTitle>Quem quer fazer</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="divide-y">
              {interessados.map((item) => (
                <li key={item._id}>
                  <Link
                    href={`/policiais/${item._id}`}
                    className="flex min-h-14 items-center gap-3 py-2 hover:bg-muted/50"
                  >
                    <span className="prefixo w-10 shrink-0 text-2xl tabular-nums">{item.posicao}º</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {item.patente} <span className="prefixo">{item.nomeGuerra}</span>
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Matrícula {item.matricula} · {item.posicao}º de {item.totalEscolhas}{' '}
                        {item.totalEscolhas === 1 ? 'escolha' : 'escolhas'}
                      </p>
                    </div>
                    <SituacaoBadge situacao={item.situacao} />
                  </Link>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={Users}
          title="Nenhum policial escolheu"
          description="Os interessados aparecem aqui quando o curso é incluído na ficha do policial."
        />
      )}

      <CursoInteresseDialog
        open={editar}
        onOpenChange={setEditar}
        curso={curso}
        onSalvo={() => router.refresh()}
      />

      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{temEscolhas ? `Desativar ${curso.nome}?` : `Excluir ${curso.nome}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {temEscolhas
                ? 'O curso foi escolhido por policiais, por isso não pode ser excluído. Desativado, ele não aparece para novas escolhas, mas continua nas fichas que já o têm.'
                : 'Nenhum policial escolheu este curso. Ele será apagado do catálogo definitivamente.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleExcluir}
              disabled={pending}
              className={temEscolhas ? undefined : 'bg-destructive text-white hover:bg-destructive/90'}
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {temEscolhas ? 'Desativar curso' : 'Excluir curso'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

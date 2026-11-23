'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Ban, CheckCheck, Loader2, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import {
  cancelarTurmaAction,
  concluirTurmaAction,
  deleteTurmaAction,
  reabrirTurmaAction,
} from '@/actions/turma-actions'
import type { StatusTurma } from '@/lib/domain'
import { toDateInput } from '@/lib/format'

interface TurmaAcoesProps {
  cursoId: string
  turmaId: string
  codigo: string
  status: StatusTurma
  dataFim?: string
  pendentes: number
}

type DialogTipo = 'concluir' | 'cancelar' | 'excluir' | null

export function TurmaAcoes({ cursoId, turmaId, codigo, status, dataFim, pendentes }: TurmaAcoesProps) {
  const router = useRouter()
  const [dialog, setDialog] = useState<DialogTipo>(null)
  const [dataTermino, setDataTermino] = useState(() => toDateInput(dataFim) || toDateInput(new Date()))
  const [confirmacao, setConfirmacao] = useState('')
  const [pending, startTransition] = useTransition()

  const fechar = () => {
    setDialog(null)
    setConfirmacao('')
  }

  const executar = (acao: () => Promise<{ error?: string } | { success: true }>, mensagem: string, depois?: () => void) =>
    startTransition(async () => {
      const res = await acao()
      if ('error' in res && res.error) {
        toast.error(res.error)
        return
      }
      toast.success(mensagem)
      fechar()
      if (depois) depois()
      router.refresh()
    })

  const aberta = status === 'planejada' || status === 'em_andamento'
  const codigoOk = confirmacao.trim().toUpperCase() === codigo

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button render={<Link href={`/cursos/${cursoId}/turmas/${turmaId}/editar`} />} variant="outline">
          <Pencil className="h-4 w-4" />
          Editar turma
        </Button>
        {aberta && (
          <Button onClick={() => setDialog('concluir')}>
            <CheckCheck className="h-4 w-4" />
            Concluir turma
          </Button>
        )}
        {aberta && (
          <Button variant="outline" onClick={() => setDialog('cancelar')}>
            <Ban className="h-4 w-4" />
            Cancelar turma
          </Button>
        )}
        {!aberta && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => executar(() => reabrirTurmaAction(turmaId), 'Turma reaberta')}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            Reabrir turma
          </Button>
        )}
        <Button variant="outline" onClick={() => setDialog('excluir')} aria-label="Excluir turma">
          <Trash2 className="h-4 w-4 text-destructive" />
          <span className="sr-only sm:not-sr-only">Excluir</span>
        </Button>
      </div>

      <AlertDialog open={dialog === 'concluir'} onOpenChange={(open) => !open && fechar()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Concluir a turma {codigo}?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendentes === 0
                ? 'Todos os participantes já têm o resultado lançado.'
                : `${pendentes} ${pendentes === 1 ? 'participante ainda inscrito ou cursando passa' : 'participantes ainda inscritos ou cursando passam'} a "concluído", com a data de término abaixo. Lance antes quem reprovou, desistiu ou faltou.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="data-termino">Data de término</Label>
            <Input id="data-termino" type="date" value={dataTermino} onChange={(event) => setDataTermino(event.target.value)} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending || !dataTermino}
              onClick={() =>
                executar(() => concluirTurmaAction(turmaId, dataTermino), 'Turma concluída')
              }
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Concluir turma
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialog === 'cancelar'} onOpenChange={(open) => !open && fechar()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar a turma {codigo}?</AlertDialogTitle>
            <AlertDialogDescription>
              A turma deixa de aceitar participantes. Os inscritos continuam registrados e a turma pode ser reaberta depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={() => executar(() => cancelarTurmaAction(turmaId), 'Turma cancelada')}
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Cancelar turma
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialog === 'excluir'} onOpenChange={(open) => !open && fechar()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a turma {codigo}?</AlertDialogTitle>
            <AlertDialogDescription>
              A turma e todas as participações serão apagadas definitivamente e somem das fichas dos policiais.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="confirmacao-codigo">
              Digite o código <span className="font-semibold">{codigo}</span> para confirmar
            </Label>
            <Input
              id="confirmacao-codigo"
              value={confirmacao}
              onChange={(event) => setConfirmacao(event.target.value)}
              autoComplete="off"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending || !codigoOk}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() =>
                executar(
                  () => deleteTurmaAction(turmaId, confirmacao),
                  'Turma excluída',
                  () => router.push(`/cursos/${cursoId}`)
                )
              }
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Excluir definitivamente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

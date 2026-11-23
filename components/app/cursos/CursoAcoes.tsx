'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArchiveRestore, Loader2, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import { deleteOrDeactivateCursoAction, setCursoAtivoAction } from '@/actions/curso-actions'

interface CursoAcoesProps {
  id: string
  nome: string
  ativo: boolean
  temTurmas: boolean
}

export function CursoAcoes({ id, nome, ativo, temTurmas }: CursoAcoesProps) {
  const router = useRouter()
  const [confirmar, setConfirmar] = useState(false)
  const [pending, startTransition] = useTransition()

  const handleExcluir = () =>
    startTransition(async () => {
      const res = await deleteOrDeactivateCursoAction(id)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      setConfirmar(false)
      if (res.resultado === 'excluido') {
        toast.success('Curso excluído')
        router.push('/cursos')
      } else {
        toast.success('Curso desativado')
      }
      router.refresh()
    })

  const handleReativar = () =>
    startTransition(async () => {
      const res = await setCursoAtivoAction(id, true)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success('Curso reativado')
      router.refresh()
    })

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button render={<Link href={`/cursos/${id}/editar`} />} className="flex-1 sm:flex-none">
          <Pencil className="h-4 w-4" />
          Editar curso
        </Button>
        {ativo ? (
          <Button variant="outline" onClick={() => setConfirmar(true)}>
            <Trash2 className="h-4 w-4 text-destructive" />
            {temTurmas ? 'Desativar' : 'Excluir'}
          </Button>
        ) : (
          <Button variant="outline" onClick={handleReativar} disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArchiveRestore className="h-4 w-4" />}
            Reativar
          </Button>
        )}
      </div>

      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {temTurmas ? `Desativar ${nome}?` : `Excluir ${nome}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {temTurmas
                ? 'O curso tem turmas registradas, por isso não pode ser excluído. Desativado, ele sai do catálogo e não aceita turmas novas, mas o histórico dos participantes continua nas fichas.'
                : 'O curso não tem turmas e será apagado definitivamente.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleExcluir}
              disabled={pending}
              className={temTurmas ? undefined : 'bg-destructive text-white hover:bg-destructive/90'}
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {temTurmas ? 'Desativar curso' : 'Excluir curso'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Archive, ArchiveRestore, Loader2, Pencil, Trash2 } from 'lucide-react'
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
import { archivePolicialAction, deletePolicialAction, restorePolicialAction } from '@/actions/policial-actions'

interface PolicialAcoesProps {
  id: string
  matricula: string
  nomeGuerra: string
  arquivado: boolean
}

export function PolicialAcoes({ id, matricula, nomeGuerra, arquivado }: PolicialAcoesProps) {
  const router = useRouter()
  const [dialog, setDialog] = useState<'arquivar' | 'excluir' | null>(null)
  const [confirmacao, setConfirmacao] = useState('')
  const [pending, startTransition] = useTransition()

  const fechar = () => {
    setDialog(null)
    setConfirmacao('')
  }

  const handleArquivar = () =>
    startTransition(async () => {
      const res = await archivePolicialAction(id)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success('Ficha arquivada')
      fechar()
      router.refresh()
    })

  const handleRestaurar = () =>
    startTransition(async () => {
      const res = await restorePolicialAction(id)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success('Ficha restaurada')
      router.refresh()
    })

  const handleExcluir = () =>
    startTransition(async () => {
      const res = await deletePolicialAction(id, confirmacao)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success('Ficha excluída')
      fechar()
      router.push('/policiais')
      router.refresh()
    })

  const confirmacaoOk = confirmacao.trim().toUpperCase() === matricula

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button render={<Link href={`/policiais/${id}/editar`} />} className="flex-1 sm:flex-none">
          <Pencil className="h-4 w-4" />
          Editar ficha
        </Button>
        {arquivado ? (
          <Button variant="outline" onClick={handleRestaurar} disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArchiveRestore className="h-4 w-4" />}
            Restaurar
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setDialog('arquivar')}>
            <Archive className="h-4 w-4" />
            Arquivar
          </Button>
        )}
        <Button variant="outline" onClick={() => setDialog('excluir')} aria-label="Excluir ficha">
          <Trash2 className="h-4 w-4 text-destructive" />
          <span className="sr-only sm:not-sr-only">Excluir</span>
        </Button>
      </div>

      <AlertDialog open={dialog === 'arquivar'} onOpenChange={(open) => !open && fechar()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar a ficha de {nomeGuerra}?</AlertDialogTitle>
            <AlertDialogDescription>
              A ficha sai das listas e dos indicadores, mas todo o histórico é mantido. Você pode restaurá-la a
              qualquer momento pelo filtro de fichas arquivadas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleArquivar} disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Arquivar ficha
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialog === 'excluir'} onOpenChange={(open) => !open && fechar()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a ficha de {nomeGuerra}?</AlertDialogTitle>
            <AlertDialogDescription>
              A ficha, a foto, as avaliações físicas e as participações em cursos serão apagadas definitivamente.
              Para manter o histórico, prefira arquivar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="confirmacao-matricula">
              Digite a matrícula <span className="font-semibold">{matricula}</span> para confirmar
            </Label>
            <Input
              id="confirmacao-matricula"
              value={confirmacao}
              onChange={(event) => setConfirmacao(event.target.value)}
              autoComplete="off"
              inputMode="numeric"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleExcluir}
              disabled={pending || !confirmacaoOk}
              className="bg-destructive text-white hover:bg-destructive/90"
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

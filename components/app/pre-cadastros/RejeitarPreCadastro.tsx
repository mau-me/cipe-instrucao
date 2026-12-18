'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, XCircle } from 'lucide-react'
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
import { rejeitarPreCadastroAction } from '@/actions/pre-cadastro-actions'

export function RejeitarPreCadastro({
  id,
  nomeGuerra,
  atualizacao,
}: {
  id: string
  nomeGuerra: string
  atualizacao: boolean
}) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [pending, startTransition] = useTransition()

  const rejeitar = () =>
    startTransition(async () => {
      const res = await rejeitarPreCadastroAction(id)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(atualizacao ? 'Atualização rejeitada' : 'Pré-cadastro rejeitado')
      setAberto(false)
      router.push('/policiais/pre-cadastros')
      router.refresh()
    })

  return (
    <>
      <Button type="button" variant="outline" className="text-destructive" onClick={() => setAberto(true)}>
        <XCircle className="h-4 w-4" />
        Rejeitar
      </Button>
      <AlertDialog open={aberto} onOpenChange={(open) => !pending && setAberto(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rejeitar {atualizacao ? 'a atualização' : 'o pré-cadastro'} de {nomeGuerra}?</AlertDialogTitle>
            <AlertDialogDescription>
              {atualizacao
                ? 'Os dados e a foto enviados serão apagados e a ficha atual continua como está.'
                : 'Os dados e a foto enviados serão apagados e nenhuma ficha será criada.'}{' '}
              O policial pode enviar de novo pelo link de cadastro.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={rejeitar}
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {atualizacao ? 'Rejeitar atualização' : 'Rejeitar pré-cadastro'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

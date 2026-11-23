'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SeletorPoliciais } from '@/components/app/policiais/SeletorPoliciais'
import { addParticipantesAction, type PolicialOpcao } from '@/actions/turma-actions'
import { SITUACAO_OPTIONS } from '@/lib/domain'
import { optionLabel } from '@/lib/format'

interface AdicionarParticipantesProps {
  turmaId: string
  policiais: PolicialOpcao[]
  inscritos: string[]
}

export function AdicionarParticipantes({ turmaId, policiais, inscritos }: AdicionarParticipantesProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const bloqueados = useMemo(() => new Set(inscritos), [inscritos])
  const opcoes = useMemo(
    () =>
      policiais.map((policial) => ({
        ...policial,
        detalhe: policial.situacao !== 'ativo' ? optionLabel(SITUACAO_OPTIONS, policial.situacao) : undefined,
      })),
    [policiais]
  )

  const handleConfirmar = (ids: string[]) =>
    startTransition(async () => {
      const res = await addParticipantesAction(turmaId, ids)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(res.adicionados === 1 ? '1 participante adicionado' : `${res.adicionados} participantes adicionados`)
      router.refresh()
    })

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        Adicionar participantes
      </Button>
      <SeletorPoliciais
        open={open}
        onOpenChange={setOpen}
        titulo="Adicionar participantes"
        descricao="Marque os policiais e confirme. Quem já está na turma aparece marcado e bloqueado."
        policiais={opcoes}
        bloqueados={bloqueados}
        rotuloBloqueado="já na turma"
        onConfirmar={handleConfirmar}
      />
    </>
  )
}

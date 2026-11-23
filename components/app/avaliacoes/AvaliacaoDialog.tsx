'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldSelect } from '@/components/app/FieldSelect'
import { FormField, issuesToErrors } from '@/components/app/FormField'
import { createAvaliacaoAction, updateAvaliacaoAction, type AvaliacaoPlain } from '@/actions/avaliacao-actions'
import { avaliacaoSchema } from '@/lib/validation'
import { RESULTADO_TAF_OPTIONS, TIPO_AVALIACAO_OPTIONS, type TafIndice } from '@/lib/domain'
import { toDateInput } from '@/lib/format'
import { indicesDoFormulario, numeroOuVazio } from './indices'

interface AvaliacaoDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  policialId: string
  nomeGuerra: string
  indices: TafIndice[]
  avaliacao?: AvaliacaoPlain
}

type FormState = {
  data: string
  tipo: string
  resultado: string
  valores: Record<string, string>
  conceito: string
  avaliador: string
  observacoes: string
}

function inicial(avaliacao?: AvaliacaoPlain): FormState {
  return {
    data: toDateInput(avaliacao?.data) || toDateInput(new Date()),
    tipo: avaliacao?.tipo ?? 'taf',
    resultado: avaliacao?.resultado ?? '',
    valores: Object.fromEntries(
      Object.entries(avaliacao?.indices ?? {}).map(([chave, valor]) => [chave, String(valor).replace('.', ',')])
    ),
    conceito: avaliacao?.conceito ?? '',
    avaliador: avaliacao?.avaliador ?? '',
    observacoes: avaliacao?.observacoes ?? '',
  }
}

export function AvaliacaoDialog(props: AvaliacaoDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-lg">
        {props.open && <Conteudo key={props.avaliacao?._id ?? 'nova'} {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function Conteudo({ onOpenChange, policialId, nomeGuerra, indices, avaliacao }: AvaliacaoDialogProps) {
  const router = useRouter()
  const [form, setForm] = useState<FormState>(() => inicial(avaliacao))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, startTransition] = useTransition()
  const campos = indicesDoFormulario(indices, avaliacao?.indices)

  const set = (key: keyof Omit<FormState, 'valores'>, value: string) =>
    setForm((current) => ({ ...current, [key]: value }))

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const payload = {
      data: form.data,
      tipo: form.tipo,
      resultado: form.resultado,
      indices: Object.fromEntries(campos.map((campo) => [campo.chave, numeroOuVazio(form.valores[campo.chave] ?? '')])),
      conceito: form.conceito,
      avaliador: form.avaliador,
      observacoes: form.observacoes,
    }
    const invalidos = Object.fromEntries(
      Object.entries(payload.indices)
        .filter(([, valor]) => typeof valor === 'number' && Number.isNaN(valor))
        .map(([chave]) => [`indices.${chave}`, 'Digite só números'])
    )
    const parsed = avaliacaoSchema.safeParse(payload)
    if (Object.keys(invalidos).length || !parsed.success) {
      setErrors({ ...(parsed.success ? {} : issuesToErrors(parsed.error.issues)), ...invalidos })
      return
    }
    setErrors({})
    startTransition(async () => {
      const res = avaliacao
        ? await updateAvaliacaoAction(avaliacao._id, payload)
        : await createAvaliacaoAction(policialId, payload)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(avaliacao ? 'Avaliação atualizada' : 'Avaliação lançada')
      onOpenChange(false)
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{avaliacao ? 'Editar avaliação' : 'Lançar avaliação física'}</DialogTitle>
        <DialogDescription>{nomeGuerra}</DialogDescription>
      </DialogHeader>
      <div className="-mx-4 grid min-h-0 flex-1 gap-4 overflow-y-auto px-4 sm:grid-cols-2">
        <FormField label="Data" htmlFor="av-data" error={errors.data}>
          <Input id="av-data" type="date" value={form.data} onChange={(event) => set('data', event.target.value)} />
        </FormField>
        <FormField label="Tipo" htmlFor="av-tipo" error={errors.tipo}>
          <FieldSelect id="av-tipo" value={form.tipo} onValueChange={(value) => set('tipo', value)} options={TIPO_AVALIACAO_OPTIONS} />
        </FormField>
        <FormField label="Resultado" htmlFor="av-resultado" error={errors.resultado} className="sm:col-span-2">
          <FieldSelect
            id="av-resultado"
            value={form.resultado}
            onValueChange={(value) => set('resultado', value)}
            options={RESULTADO_TAF_OPTIONS}
            emptyLabel="Selecione"
          />
        </FormField>
        {campos.map((campo) => (
          <FormField
            key={campo.chave}
            label={`${campo.rotulo} (${campo.unidade})`}
            htmlFor={`av-indice-${campo.chave}`}
            error={errors[`indices.${campo.chave}`]}
            hint={campo.ativo ? undefined : 'Índice desativado'}
          >
            <Input
              id={`av-indice-${campo.chave}`}
              inputMode="decimal"
              value={form.valores[campo.chave] ?? ''}
              onChange={(event) =>
                setForm((current) => ({ ...current, valores: { ...current.valores, [campo.chave]: event.target.value } }))
              }
            />
          </FormField>
        ))}
        <FormField label="Conceito" htmlFor="av-conceito" error={errors.conceito} hint="Opcional. Ex.: Bom, Excelente">
          <Input id="av-conceito" value={form.conceito} onChange={(event) => set('conceito', event.target.value)} />
        </FormField>
        <FormField label="Avaliador" htmlFor="av-avaliador" error={errors.avaliador}>
          <Input id="av-avaliador" value={form.avaliador} onChange={(event) => set('avaliador', event.target.value)} />
        </FormField>
        <FormField label="Observações" htmlFor="av-observacoes" error={errors.observacoes} className="sm:col-span-2">
          <Textarea id="av-observacoes" rows={3} value={form.observacoes} onChange={(event) => set('observacoes', event.target.value)} />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {avaliacao ? 'Salvar alterações' : 'Lançar avaliação'}
        </Button>
      </DialogFooter>
    </form>
  )
}

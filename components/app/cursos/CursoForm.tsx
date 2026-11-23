'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { FieldSelect } from '@/components/app/FieldSelect'
import { FormField, FormSection, issuesToErrors, scrollToFirstError } from '@/components/app/FormField'
import { createCursoAction, updateCursoAction, type CursoPlain } from '@/actions/curso-actions'
import { cursoSchema } from '@/lib/validation'
import { AREA_OPTIONS, TIPO_CAPACITACAO_OPTIONS } from '@/lib/domain'

type FormState = {
  nome: string
  sigla: string
  tipo: string
  area: string
  cargaHorariaPadrao: string
  reciclagemMeses: string
  ementa: string
}

function fromCurso(curso?: CursoPlain): FormState {
  return {
    nome: curso?.nome ?? '',
    sigla: curso?.sigla ?? '',
    tipo: curso?.tipo ?? 'curso',
    area: curso?.area ?? '',
    cargaHorariaPadrao: curso?.cargaHorariaPadrao ? String(curso.cargaHorariaPadrao) : '',
    reciclagemMeses: curso?.reciclagemMeses ? String(curso.reciclagemMeses) : '',
    ementa: curso?.ementa ?? '',
  }
}

function toNumber(value: string) {
  return value.trim() === '' ? '' : Number(value)
}

export function CursoForm({ curso }: { curso?: CursoPlain }) {
  const router = useRouter()
  const isEdit = !!curso
  const [form, setForm] = useState<FormState>(() => fromCurso(curso))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, startTransition] = useTransition()

  const set = (key: keyof FormState, value: string) => setForm((current) => ({ ...current, [key]: value }))

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const payload = {
      ...form,
      cargaHorariaPadrao: toNumber(form.cargaHorariaPadrao),
      reciclagemMeses: toNumber(form.reciclagemMeses),
      ativo: curso?.ativo ?? true,
    }
    const parsed = cursoSchema.safeParse(payload)
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error.issues))
      toast.error('Revise os campos destacados')
      scrollToFirstError()
      return
    }
    setErrors({})
    startTransition(async () => {
      const res = isEdit ? await updateCursoAction(curso!._id, payload) : await createCursoAction(payload)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(isEdit ? 'Curso atualizado' : 'Curso cadastrado')
      router.push(`/cursos/${res.id}`)
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <FormSection title="Dados do curso">
        <FormField label="Nome" htmlFor="nome" error={errors.nome} className="sm:col-span-2">
          <Input id="nome" value={form.nome} onChange={(event) => set('nome', event.target.value)} autoComplete="off" />
        </FormField>
        <FormField label="Sigla" htmlFor="sigla" error={errors.sigla} hint="Opcional. Ex.: APH, CTP">
          <Input
            id="sigla"
            value={form.sigla}
            onChange={(event) => set('sigla', event.target.value)}
            autoComplete="off"
            className="uppercase"
          />
        </FormField>
        <FormField label="Tipo" htmlFor="tipo" error={errors.tipo}>
          <FieldSelect id="tipo" value={form.tipo} onValueChange={(value) => set('tipo', value)} options={TIPO_CAPACITACAO_OPTIONS} />
        </FormField>
        <FormField label="Área" htmlFor="area" error={errors.area}>
          <FieldSelect
            id="area"
            value={form.area}
            onValueChange={(value) => set('area', value)}
            options={AREA_OPTIONS}
            emptyLabel="Selecione"
          />
        </FormField>
        <FormField
          label="Carga horária padrão (h)"
          htmlFor="cargaHorariaPadrao"
          error={errors.cargaHorariaPadrao}
          hint="Sugerida ao abrir uma turma"
        >
          <Input
            id="cargaHorariaPadrao"
            type="number"
            inputMode="numeric"
            min={1}
            value={form.cargaHorariaPadrao}
            onChange={(event) => set('cargaHorariaPadrao', event.target.value)}
          />
        </FormField>
        <FormField
          label="Reciclagem (meses)"
          htmlFor="reciclagemMeses"
          error={errors.reciclagemMeses}
          hint="Validade da capacitação. Deixe vazio se não vence."
        >
          <Input
            id="reciclagemMeses"
            type="number"
            inputMode="numeric"
            min={1}
            value={form.reciclagemMeses}
            onChange={(event) => set('reciclagemMeses', event.target.value)}
          />
        </FormField>
        <FormField label="Ementa" htmlFor="ementa" error={errors.ementa} className="sm:col-span-2">
          <Textarea id="ementa" rows={5} value={form.ementa} onChange={(event) => set('ementa', event.target.value)} />
        </FormField>
      </FormSection>

      {isEdit && (
        <p className="text-sm text-muted-foreground">
          Mudar a reciclagem recalcula a validade de todos que já concluíram este curso.
        </p>
      )}

      <div className="sticky bottom-20 z-10 flex gap-2 lg:bottom-4">
        <Button type="button" variant="outline" size="lg" className="flex-1 bg-card" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" className="flex-[2]" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isEdit ? 'Salvar alterações' : 'Cadastrar curso'}
        </Button>
      </div>
    </form>
  )
}

'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Plus, Save, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldSelect } from '@/components/app/FieldSelect'
import { FormField, FormSection, issuesToErrors, scrollToFirstError } from '@/components/app/FormField'
import {
  createTurmaAction,
  updateTurmaAction,
  type PolicialOpcao,
  type TurmaPlain,
} from '@/actions/turma-actions'
import { turmaSchema } from '@/lib/validation'
import { STATUS_TURMA_OPTIONS } from '@/lib/domain'
import { toDateInput } from '@/lib/format'

type InstrutorForm = { key: string; nome: string; policialId: string }

type FormState = {
  codigo: string
  status: string
  dataInicio: string
  dataFim: string
  local: string
  cargaHoraria: string
  vagas: string
  instrutores: InstrutorForm[]
  observacoes: string
}

function novaChave() {
  return Math.random().toString(36).slice(2, 10)
}

function rotuloPolicial(policial: PolicialOpcao) {
  return `${policial.patente} ${policial.nomeGuerra} (${policial.matricula})`
}

function fromTurma(turma: TurmaPlain | undefined, codigoSugerido: string, policiais: PolicialOpcao[]): FormState {
  const porId = new Map(policiais.map((policial) => [policial._id, policial]))
  return {
    codigo: turma?.codigo ?? codigoSugerido,
    status: turma?.status ?? 'planejada',
    dataInicio: toDateInput(turma?.dataInicio),
    dataFim: toDateInput(turma?.dataFim),
    local: turma?.local ?? '',
    cargaHoraria: turma?.cargaHoraria ? String(turma.cargaHoraria) : '',
    vagas: turma?.vagas ? String(turma.vagas) : '',
    instrutores: (turma?.instrutores ?? []).map((instrutor) => {
      const policial = instrutor.policialId ? porId.get(instrutor.policialId) : undefined
      return {
        key: novaChave(),
        nome: policial ? rotuloPolicial(policial) : instrutor.nome,
        policialId: instrutor.policialId ?? '',
      }
    }),
    observacoes: turma?.observacoes ?? '',
  }
}

interface TurmaFormProps {
  cursoId: string
  cargaHorariaPadrao?: number
  turma?: TurmaPlain
  codigoSugerido?: string
  policiais: PolicialOpcao[]
}

export function TurmaForm({ cursoId, cargaHorariaPadrao, turma, codigoSugerido = '', policiais }: TurmaFormProps) {
  const router = useRouter()
  const isEdit = !!turma
  const [form, setForm] = useState<FormState>(() => fromTurma(turma, codigoSugerido, policiais))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, startTransition] = useTransition()

  const porRotulo = useMemo(
    () => new Map(policiais.map((policial) => [rotuloPolicial(policial), policial])),
    [policiais]
  )

  const statusFechado = turma?.status === 'concluida' || turma?.status === 'cancelada'
  const statusOptions = STATUS_TURMA_OPTIONS.filter(
    (option) => option.value === 'planejada' || option.value === 'em_andamento' || option.value === turma?.status
  )

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const updateInstrutor = (key: string, nome: string) => {
    const policial = porRotulo.get(nome)
    set(
      'instrutores',
      form.instrutores.map((item) => (item.key === key ? { ...item, nome, policialId: policial?._id ?? '' } : item))
    )
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const payload = {
      codigo: form.codigo,
      status: form.status,
      dataInicio: form.dataInicio,
      dataFim: form.dataFim,
      local: form.local,
      cargaHoraria: form.cargaHoraria.trim() === '' ? '' : Number(form.cargaHoraria),
      vagas: form.vagas.trim() === '' ? '' : Number(form.vagas),
      instrutores: form.instrutores
        .filter((item) => item.nome.trim())
        .map((item) => {
          const policial = item.policialId ? policiais.find((p) => p._id === item.policialId) : undefined
          return {
            policialId: item.policialId,
            nome: policial ? `${policial.patente} ${policial.nomeGuerra}` : item.nome.trim(),
          }
        }),
      observacoes: form.observacoes,
    }
    const parsed = turmaSchema.safeParse(payload)
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error.issues))
      toast.error('Revise os campos destacados')
      scrollToFirstError()
      return
    }
    setErrors({})
    startTransition(async () => {
      const res = isEdit ? await updateTurmaAction(turma!._id, payload) : await createTurmaAction(cursoId, payload)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(isEdit ? 'Turma atualizada' : 'Turma aberta')
      router.push(`/cursos/${cursoId}/turmas/${res.id}`)
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <FormSection title="Dados da turma">
        <FormField label="Código" htmlFor="codigo" error={errors.codigo} hint="Ex.: 2026/01">
          <Input id="codigo" value={form.codigo} onChange={(event) => set('codigo', event.target.value)} autoComplete="off" />
        </FormField>
        <FormField
          label="Status"
          htmlFor="status"
          error={errors.status}
          hint={statusFechado ? 'Use "Reabrir turma" na página da turma para mudar o status.' : 'Para concluir ou cancelar, use os botões da turma.'}
        >
          {statusFechado ? (
            <Input id="status" value={statusOptions.find((option) => option.value === form.status)?.label ?? ''} disabled />
          ) : (
            <FieldSelect id="status" value={form.status} onValueChange={(value) => set('status', value)} options={statusOptions} />
          )}
        </FormField>
        <FormField label="Início" htmlFor="dataInicio" error={errors.dataInicio}>
          <Input id="dataInicio" type="date" value={form.dataInicio} onChange={(event) => set('dataInicio', event.target.value)} />
        </FormField>
        <FormField label="Término" htmlFor="dataFim" error={errors.dataFim} hint="Obrigatório para concluir a turma">
          <Input id="dataFim" type="date" value={form.dataFim} onChange={(event) => set('dataFim', event.target.value)} />
        </FormField>
        <FormField label="Local" htmlFor="local" error={errors.local} className="sm:col-span-2">
          <Input id="local" value={form.local} onChange={(event) => set('local', event.target.value)} />
        </FormField>
        <FormField
          label="Carga horária (h)"
          htmlFor="cargaHoraria"
          error={errors.cargaHoraria}
          hint={cargaHorariaPadrao ? `Vazio usa a padrão do curso (${cargaHorariaPadrao} h)` : undefined}
        >
          <Input
            id="cargaHoraria"
            type="number"
            inputMode="numeric"
            min={1}
            value={form.cargaHoraria}
            placeholder={cargaHorariaPadrao ? String(cargaHorariaPadrao) : undefined}
            onChange={(event) => set('cargaHoraria', event.target.value)}
          />
        </FormField>
        <FormField label="Vagas" htmlFor="vagas" error={errors.vagas} hint="Opcional">
          <Input
            id="vagas"
            type="number"
            inputMode="numeric"
            min={1}
            value={form.vagas}
            onChange={(event) => set('vagas', event.target.value)}
          />
        </FormField>
      </FormSection>

      <Card>
        <CardHeader>
          <CardTitle>Instrutores</CardTitle>
          <CardDescription>
            Escolha um policial da lista ou digite o nome de um instrutor de fora da CIPE.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <datalist id="instrutores-sugestoes">
            {policiais.map((policial) => (
              <option key={policial._id} value={rotuloPolicial(policial)} />
            ))}
          </datalist>
          {form.instrutores.map((item, index) => (
            <div key={item.key} className="flex items-start gap-2">
              <div className="flex-1 space-y-1">
                <Input
                  aria-label={`Instrutor ${index + 1}`}
                  list="instrutores-sugestoes"
                  value={item.nome}
                  onChange={(event) => updateInstrutor(item.key, event.target.value)}
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground">
                  {item.policialId ? 'Policial da CIPE' : item.nome.trim() ? 'Instrutor externo' : ''}
                </p>
                {errors[`instrutores.${index}.nome`] && (
                  <p className="text-sm text-destructive" role="alert">
                    {errors[`instrutores.${index}.nome`]}
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={`Remover instrutor ${index + 1}`}
                onClick={() => set('instrutores', form.instrutores.filter((other) => other.key !== item.key))}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => set('instrutores', [...form.instrutores, { key: novaChave(), nome: '', policialId: '' }])}
          >
            <Plus className="h-4 w-4" />
            Adicionar instrutor
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Observações</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            id="observacoes"
            aria-label="Observações"
            rows={3}
            value={form.observacoes}
            onChange={(event) => set('observacoes', event.target.value)}
          />
          {errors.observacoes && (
            <p className="mt-1.5 text-sm text-destructive" role="alert">
              {errors.observacoes}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="sticky bottom-20 z-10 flex gap-2 lg:bottom-4">
        <Button type="button" variant="outline" size="lg" className="flex-1 bg-card" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" className="flex-[2]" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isEdit ? 'Salvar alterações' : 'Abrir turma'}
        </Button>
      </div>
    </form>
  )
}

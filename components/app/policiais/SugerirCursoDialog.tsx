'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FormField, issuesToErrors } from '@/components/app/FormField'
import { cursoInteresseSchema } from '@/lib/validation'
import type { CursoSugerido } from '@/lib/domain'

interface SugerirCursoDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  curso?: CursoSugerido
  onSalvo: (curso: CursoSugerido) => void
}

function novoId() {
  return Math.random().toString(36).slice(2, 10).padEnd(6, '0')
}

export function SugerirCursoDialog(props: SugerirCursoDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {props.open && <Conteudo key={props.curso?.id ?? 'novo'} {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function Conteudo({ onOpenChange, curso, onSalvo }: SugerirCursoDialogProps) {
  const [form, setForm] = useState({
    nome: curso?.nome ?? '',
    sigla: curso?.sigla ?? '',
    instituicao: curso?.instituicao ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const set = (campo: keyof typeof form, valor: string) => setForm((atual) => ({ ...atual, [campo]: valor }))

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const parsed = cursoInteresseSchema.safeParse(form)
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error.issues))
      return
    }
    onSalvo({
      id: curso?.id ?? novoId(),
      nome: parsed.data.nome,
      ...(parsed.data.sigla ? { sigla: parsed.data.sigla } : {}),
      instituicao: parsed.data.instituicao,
    })
    onOpenChange(false)
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{curso ? 'Editar curso sugerido' : 'Sugerir curso'}</DialogTitle>
        <DialogDescription>
          {curso
            ? 'Ao aprovar a ficha, o curso entra no catálogo com estes dados.'
            : 'A Coordenação de Instrução vai validar o curso antes de incluí-lo na lista oficial.'}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <FormField label="Nome" htmlFor="cs-nome" error={errors.nome}>
          <Input id="cs-nome" value={form.nome} onChange={(event) => set('nome', event.target.value)} />
        </FormField>
        <FormField label="Sigla" htmlFor="cs-sigla" error={errors.sigla} hint="Opcional. Ex.: PATAMO, COPES">
          <Input id="cs-sigla" value={form.sigla} onChange={(event) => set('sigla', event.target.value.toUpperCase())} />
        </FormField>
        <FormField label="Instituição" htmlFor="cs-instituicao" error={errors.instituicao} hint="Ex.: PMBA, PRF, Exército">
          <Input id="cs-instituicao" value={form.instituicao} onChange={(event) => set('instituicao', event.target.value)} />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button type="submit">
          <Check className="h-4 w-4" />
          {curso ? 'Salvar' : 'Adicionar sugestão'}
        </Button>
      </DialogFooter>
    </form>
  )
}

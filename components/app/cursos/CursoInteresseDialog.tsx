'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Loader2, Save } from 'lucide-react'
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
import {
  createCursoInteresseAction,
  updateCursoInteresseAction,
  type CursoInteresseOpcao,
} from '@/actions/curso-interesse-actions'
import { cursoInteresseSchema } from '@/lib/validation'

interface CursoInteresseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  curso?: CursoInteresseOpcao
  onSalvo: (curso: CursoInteresseOpcao) => void
}

export function CursoInteresseDialog(props: CursoInteresseDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {props.open && <Conteudo key={props.curso?._id ?? 'novo'} {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function Conteudo({ onOpenChange, curso, onSalvo }: CursoInteresseDialogProps) {
  const [form, setForm] = useState({
    nome: curso?.nome ?? '',
    sigla: curso?.sigla ?? '',
    instituicao: curso?.instituicao ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, startTransition] = useTransition()

  const set = (campo: keyof typeof form, valor: string) => setForm((atual) => ({ ...atual, [campo]: valor }))

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const parsed = cursoInteresseSchema.safeParse(form)
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error.issues))
      return
    }
    setErrors({})
    startTransition(async () => {
      if (curso) {
        const res = await updateCursoInteresseAction(curso._id, form)
        if ('error' in res) {
          toast.error(res.error)
          return
        }
        toast.success('Curso atualizado')
        onSalvo({ ...curso, ...parsed.data })
      } else {
        const res = await createCursoInteresseAction(form)
        if ('error' in res) {
          toast.error(res.error)
          return
        }
        toast.success('Curso cadastrado no catálogo')
        onSalvo(res.curso)
      }
      onOpenChange(false)
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{curso ? 'Editar curso' : 'Novo curso no catálogo'}</DialogTitle>
        <DialogDescription>Cursos da PMBA ou de outras instituições que os policiais podem querer fazer.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <FormField label="Nome" htmlFor="ci-nome" error={errors.nome}>
          <Input id="ci-nome" value={form.nome} onChange={(event) => set('nome', event.target.value)} />
        </FormField>
        <FormField label="Sigla" htmlFor="ci-sigla" error={errors.sigla} hint="Opcional. Ex.: PATAMO, COPES">
          <Input id="ci-sigla" value={form.sigla} onChange={(event) => set('sigla', event.target.value.toUpperCase())} />
        </FormField>
        <FormField label="Instituição" htmlFor="ci-instituicao" error={errors.instituicao} hint="Ex.: PMBA, PRF, Exército">
          <Input id="ci-instituicao" value={form.instituicao} onChange={(event) => set('instituicao', event.target.value)} />
        </FormField>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {curso ? 'Salvar alterações' : 'Cadastrar curso'}
        </Button>
      </DialogFooter>
    </form>
  )
}

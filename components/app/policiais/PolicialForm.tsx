'use client'

import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Camera, Loader2, Plus, Save, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldSelect } from '@/components/app/FieldSelect'
import { ChipToggleGroup } from '@/components/app/ChipToggleGroup'
import { TagInput } from '@/components/app/TagInput'
import { FotoPolicial } from './FotoPolicial'
import { createPolicialAction, updatePolicialAction, type PolicialPlain } from '@/actions/policial-actions'
import { PATENTE_OPTIONS, policialSchema } from '@/lib/validation'
import {
  AREA_OPTIONS,
  ESCOLARIDADE_OPTIONS,
  SEXO_OPTIONS,
  SITUACAO_OPTIONS,
  TIPO_SANGUINEO_OPTIONS,
  type Area,
} from '@/lib/domain'
import { compressImage, cn } from '@/lib/utils'
import { formatCpf } from '@/lib/cpf'
import { toDateInput } from '@/lib/format'

type CursoExternoForm = {
  id: string
  nome: string
  instituicao: string
  cargaHoraria: string
  conclusao: string
  certificadoNumero: string
}

type FormState = {
  matricula: string
  nomeCompleto: string
  nomeGuerra: string
  patente: string
  cpf: string
  dataNascimento: string
  sexo: string
  tipoSanguineo: string
  situacao: string
  dataInclusaoPmba: string
  dataApresentacaoCipe: string
  pelotao: string
  funcao: string
  contato: { telefone: string; email: string; cidade: string; bairro: string }
  contatoEmergencia: { nome: string; parentesco: string; telefone: string }
  formacao: { escolaridade: string; cursoSuperior: string }
  saude: {
    planoOperadora: string
    planoNome: string
    planoCarteira: string
    planoValidade: string
    alergias: string
    restricoes: string
  }
  habilitacoes: { cnhCategoria: string; cnhValidade: string; armamentos: string[] }
  interesses: Area[]
  instrutorAreas: Area[]
  cursosExternos: CursoExternoForm[]
  observacoes: string
}

const PATENTE_ITEMS = PATENTE_OPTIONS.map((value) => ({ value, label: value }))
const TIPO_SANGUINEO_ITEMS = TIPO_SANGUINEO_OPTIONS.map((value) => ({ value, label: value }))

function novoId() {
  return Math.random().toString(36).slice(2, 10)
}

function fromPolicial(policial?: PolicialPlain): FormState {
  return {
    matricula: policial?.matricula ?? '',
    nomeCompleto: policial?.nomeCompleto ?? '',
    nomeGuerra: policial?.nomeGuerra ?? '',
    patente: policial?.patente ?? '',
    cpf: formatCpf(policial?.cpf),
    dataNascimento: toDateInput(policial?.dataNascimento),
    sexo: policial?.sexo ?? '',
    tipoSanguineo: policial?.tipoSanguineo ?? '',
    situacao: policial?.situacao ?? 'ativo',
    dataInclusaoPmba: toDateInput(policial?.dataInclusaoPmba),
    dataApresentacaoCipe: toDateInput(policial?.dataApresentacaoCipe),
    pelotao: policial?.pelotao ?? '',
    funcao: policial?.funcao ?? '',
    contato: {
      telefone: policial?.contato?.telefone ?? '',
      email: policial?.contato?.email ?? '',
      cidade: policial?.contato?.cidade ?? '',
      bairro: policial?.contato?.bairro ?? '',
    },
    contatoEmergencia: {
      nome: policial?.contatoEmergencia?.nome ?? '',
      parentesco: policial?.contatoEmergencia?.parentesco ?? '',
      telefone: policial?.contatoEmergencia?.telefone ?? '',
    },
    formacao: {
      escolaridade: policial?.formacao?.escolaridade ?? '',
      cursoSuperior: policial?.formacao?.cursoSuperior ?? '',
    },
    saude: {
      planoOperadora: policial?.saude?.planoOperadora ?? '',
      planoNome: policial?.saude?.planoNome ?? '',
      planoCarteira: policial?.saude?.planoCarteira ?? '',
      planoValidade: toDateInput(policial?.saude?.planoValidade),
      alergias: policial?.saude?.alergias ?? '',
      restricoes: policial?.saude?.restricoes ?? '',
    },
    habilitacoes: {
      cnhCategoria: policial?.habilitacoes?.cnhCategoria ?? '',
      cnhValidade: toDateInput(policial?.habilitacoes?.cnhValidade),
      armamentos: policial?.habilitacoes?.armamentos ?? [],
    },
    interesses: policial?.interesses ?? [],
    instrutorAreas: policial?.instrutorAreas ?? [],
    cursosExternos: (policial?.cursosExternos ?? []).map((curso) => ({
      id: curso.id,
      nome: curso.nome,
      instituicao: curso.instituicao,
      cargaHoraria: curso.cargaHoraria ? String(curso.cargaHoraria) : '',
      conclusao: toDateInput(curso.conclusao),
      certificadoNumero: curso.certificadoNumero ?? '',
    })),
    observacoes: policial?.observacoes ?? '',
  }
}

function toPayload(state: FormState) {
  return {
    ...state,
    cursosExternos: state.cursosExternos.map((curso) => ({
      ...curso,
      cargaHoraria: curso.cargaHoraria ? Number(curso.cargaHoraria) : '',
    })),
  }
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  hint?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">{children}</CardContent>
    </Card>
  )
}

interface PolicialFormProps {
  policial?: PolicialPlain
  sugestoes: { pelotoes: string[]; funcoes: string[]; armamentos: string[] }
}

export function PolicialForm({ policial, sugestoes }: PolicialFormProps) {
  const router = useRouter()
  const isEdit = !!policial
  const [form, setForm] = useState<FormState>(() => fromPolicial(policial))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [fotoFile, setFotoFile] = useState<File | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string | undefined>()
  const [removerFoto, setRemoverFoto] = useState(false)
  const [processandoFoto, setProcessandoFoto] = useState(false)
  const [pending, startTransition] = useTransition()
  const fotoInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    }
  }, [fotoPreview])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const setNested = <K extends 'contato' | 'contatoEmergencia' | 'formacao' | 'saude' | 'habilitacoes'>(
    key: K,
    field: keyof FormState[K],
    value: FormState[K][keyof FormState[K]]
  ) => setForm((current) => ({ ...current, [key]: { ...current[key], [field]: value } }))

  const updateCurso = (id: string, field: keyof CursoExternoForm, value: string) =>
    set(
      'cursosExternos',
      form.cursosExternos.map((curso) => (curso.id === id ? { ...curso, [field]: value } : curso))
    )

  const handleFoto = async (file: File | undefined) => {
    if (!file) return
    setProcessandoFoto(true)
    try {
      const compressed = await compressImage(file)
      if (fotoPreview) URL.revokeObjectURL(fotoPreview)
      setFotoFile(compressed)
      setFotoPreview(URL.createObjectURL(compressed))
      setRemoverFoto(false)
    } catch {
      toast.error('Não foi possível processar a foto. Tente outra imagem.')
    } finally {
      setProcessandoFoto(false)
      if (fotoInputRef.current) fotoInputRef.current.value = ''
    }
  }

  const handleRemoverFoto = () => {
    if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    setFotoFile(null)
    setFotoPreview(undefined)
    setRemoverFoto(true)
  }

  const err = (path: string) => errors[path]

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const payload = toPayload(form)
    const parsed = policialSchema.safeParse(payload)
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.')
        if (!next[path]) next[path] = issue.message
      }
      setErrors(next)
      toast.error('Revise os campos destacados')
      const first = document.querySelector('[role="alert"]')
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setErrors({})

    const formData = new FormData()
    formData.set('dados', JSON.stringify(payload))
    if (fotoFile) formData.set('foto', fotoFile)
    if (removerFoto) formData.set('removerFoto', '1')

    startTransition(async () => {
      const res = isEdit
        ? await updatePolicialAction(policial!._id, formData)
        : await createPolicialAction(formData)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(isEdit ? 'Ficha atualizada' : 'Ficha cadastrada')
      router.push(`/policiais/${res.id}`)
      router.refresh()
    })
  }

  const fotoAtual = removerFoto ? undefined : policial?.fotoId
  const temFoto = !!fotoPreview || !!fotoAtual

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Card>
        <CardContent className="flex flex-col items-center gap-4 sm:flex-row">
          <FotoPolicial
            src={fotoPreview}
            fotoId={fotoAtual}
            nome={form.nomeGuerra || form.nomeCompleto || '?'}
            className="size-28 text-3xl"
          />
          <div className="flex w-full flex-col gap-2 sm:w-auto">
            <input
              ref={fotoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              id="foto"
              onChange={(event) => handleFoto(event.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => fotoInputRef.current?.click()}
              disabled={processandoFoto}
            >
              {processandoFoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              {temFoto ? 'Trocar foto' : 'Tirar ou escolher foto'}
            </Button>
            {temFoto && (
              <Button type="button" variant="ghost" onClick={handleRemoverFoto}>
                <X className="h-4 w-4" />
                Remover foto
              </Button>
            )}
            <p className="text-xs text-muted-foreground">A foto é reduzida automaticamente antes de enviar.</p>
          </div>
        </CardContent>
      </Card>

      <Section title="Identificação">
        <Field label="Matrícula" htmlFor="matricula" error={err('matricula')}>
          <Input
            id="matricula"
            value={form.matricula}
            onChange={(event) => set('matricula', event.target.value)}
            autoComplete="off"
            inputMode="numeric"
          />
        </Field>
        <Field label="Patente" htmlFor="patente" error={err('patente')}>
          <FieldSelect
            id="patente"
            value={form.patente}
            onValueChange={(value) => set('patente', value)}
            options={PATENTE_ITEMS}
            emptyLabel="Selecione"
          />
        </Field>
        <Field label="Nome completo" htmlFor="nomeCompleto" error={err('nomeCompleto')} className="sm:col-span-2">
          <Input
            id="nomeCompleto"
            value={form.nomeCompleto}
            onChange={(event) => set('nomeCompleto', event.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="Nome de guerra" htmlFor="nomeGuerra" error={err('nomeGuerra')}>
          <Input
            id="nomeGuerra"
            value={form.nomeGuerra}
            onChange={(event) => set('nomeGuerra', event.target.value)}
            autoComplete="off"
            className="uppercase"
          />
        </Field>
        <Field label="CPF" htmlFor="cpf" error={err('cpf')} hint="Opcional">
          <Input
            id="cpf"
            value={form.cpf}
            onChange={(event) => set('cpf', event.target.value)}
            onBlur={() => set('cpf', formatCpf(form.cpf))}
            inputMode="numeric"
            autoComplete="off"
          />
        </Field>
        <Field label="Data de nascimento" htmlFor="dataNascimento" error={err('dataNascimento')}>
          <Input
            id="dataNascimento"
            type="date"
            value={form.dataNascimento}
            onChange={(event) => set('dataNascimento', event.target.value)}
          />
        </Field>
        <Field label="Sexo" htmlFor="sexo">
          <FieldSelect
            id="sexo"
            value={form.sexo}
            onValueChange={(value) => set('sexo', value)}
            options={SEXO_OPTIONS}
            emptyLabel="Não informado"
          />
        </Field>
        <Field label="Tipo sanguíneo" htmlFor="tipoSanguineo">
          <FieldSelect
            id="tipoSanguineo"
            value={form.tipoSanguineo}
            onValueChange={(value) => set('tipoSanguineo', value)}
            options={TIPO_SANGUINEO_ITEMS}
            emptyLabel="Não informado"
          />
        </Field>
      </Section>

      <Section title="Situação funcional">
        <Field label="Situação" htmlFor="situacao" error={err('situacao')}>
          <FieldSelect
            id="situacao"
            value={form.situacao}
            onValueChange={(value) => set('situacao', value)}
            options={SITUACAO_OPTIONS}
          />
        </Field>
        <Field label="Pelotão / equipe" htmlFor="pelotao">
          <Input
            id="pelotao"
            list="pelotao-sugestoes"
            value={form.pelotao}
            onChange={(event) => set('pelotao', event.target.value)}
            autoComplete="off"
          />
          <datalist id="pelotao-sugestoes">
            {sugestoes.pelotoes.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        <Field label="Função" htmlFor="funcao">
          <Input
            id="funcao"
            list="funcao-sugestoes"
            value={form.funcao}
            onChange={(event) => set('funcao', event.target.value)}
            autoComplete="off"
          />
          <datalist id="funcao-sugestoes">
            {sugestoes.funcoes.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        <Field label="Inclusão na PMBA" htmlFor="dataInclusaoPmba" error={err('dataInclusaoPmba')}>
          <Input
            id="dataInclusaoPmba"
            type="date"
            value={form.dataInclusaoPmba}
            onChange={(event) => set('dataInclusaoPmba', event.target.value)}
          />
        </Field>
        <Field label="Apresentação na CIPE" htmlFor="dataApresentacaoCipe" error={err('dataApresentacaoCipe')}>
          <Input
            id="dataApresentacaoCipe"
            type="date"
            value={form.dataApresentacaoCipe}
            onChange={(event) => set('dataApresentacaoCipe', event.target.value)}
          />
        </Field>
      </Section>

      <Section title="Contato">
        <Field label="Telefone" htmlFor="telefone" error={err('contato.telefone')}>
          <Input
            id="telefone"
            type="tel"
            value={form.contato.telefone}
            onChange={(event) => setNested('contato', 'telefone', event.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="Email" htmlFor="email" error={err('contato.email')}>
          <Input
            id="email"
            type="email"
            value={form.contato.email}
            onChange={(event) => setNested('contato', 'email', event.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="Cidade" htmlFor="cidade">
          <Input
            id="cidade"
            value={form.contato.cidade}
            onChange={(event) => setNested('contato', 'cidade', event.target.value)}
          />
        </Field>
        <Field label="Bairro" htmlFor="bairro">
          <Input
            id="bairro"
            value={form.contato.bairro}
            onChange={(event) => setNested('contato', 'bairro', event.target.value)}
          />
        </Field>
      </Section>

      <Section title="Contato de emergência">
        <Field label="Nome" htmlFor="emergenciaNome">
          <Input
            id="emergenciaNome"
            value={form.contatoEmergencia.nome}
            onChange={(event) => setNested('contatoEmergencia', 'nome', event.target.value)}
          />
        </Field>
        <Field label="Parentesco" htmlFor="emergenciaParentesco">
          <Input
            id="emergenciaParentesco"
            value={form.contatoEmergencia.parentesco}
            onChange={(event) => setNested('contatoEmergencia', 'parentesco', event.target.value)}
          />
        </Field>
        <Field label="Telefone" htmlFor="emergenciaTelefone">
          <Input
            id="emergenciaTelefone"
            type="tel"
            value={form.contatoEmergencia.telefone}
            onChange={(event) => setNested('contatoEmergencia', 'telefone', event.target.value)}
          />
        </Field>
      </Section>

      <Section title="Formação">
        <Field label="Escolaridade" htmlFor="escolaridade">
          <FieldSelect
            id="escolaridade"
            value={form.formacao.escolaridade}
            onValueChange={(value) => setNested('formacao', 'escolaridade', value)}
            options={ESCOLARIDADE_OPTIONS}
            emptyLabel="Não informada"
          />
        </Field>
        <Field label="Curso superior" htmlFor="cursoSuperior">
          <Input
            id="cursoSuperior"
            value={form.formacao.cursoSuperior}
            onChange={(event) => setNested('formacao', 'cursoSuperior', event.target.value)}
          />
        </Field>
      </Section>

      <Section title="Saúde" description="Dado sensível: preencha apenas o necessário para a instrução.">
        <Field label="Operadora do plano" htmlFor="planoOperadora">
          <Input
            id="planoOperadora"
            value={form.saude.planoOperadora}
            onChange={(event) => setNested('saude', 'planoOperadora', event.target.value)}
          />
        </Field>
        <Field label="Plano" htmlFor="planoNome">
          <Input
            id="planoNome"
            value={form.saude.planoNome}
            onChange={(event) => setNested('saude', 'planoNome', event.target.value)}
          />
        </Field>
        <Field label="Número da carteirinha" htmlFor="planoCarteira">
          <Input
            id="planoCarteira"
            value={form.saude.planoCarteira}
            onChange={(event) => setNested('saude', 'planoCarteira', event.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="Validade do plano" htmlFor="planoValidade" error={err('saude.planoValidade')}>
          <Input
            id="planoValidade"
            type="date"
            value={form.saude.planoValidade}
            onChange={(event) => setNested('saude', 'planoValidade', event.target.value)}
          />
        </Field>
        <Field label="Alergias" htmlFor="alergias" className="sm:col-span-2" error={err('saude.alergias')}>
          <Textarea
            id="alergias"
            rows={2}
            value={form.saude.alergias}
            onChange={(event) => setNested('saude', 'alergias', event.target.value)}
          />
        </Field>
        <Field
          label="Restrições para atividades"
          htmlFor="restricoes"
          className="sm:col-span-2"
          error={err('saude.restricoes')}
        >
          <Textarea
            id="restricoes"
            rows={2}
            value={form.saude.restricoes}
            onChange={(event) => setNested('saude', 'restricoes', event.target.value)}
          />
        </Field>
      </Section>

      <Section title="Habilitações">
        <Field label="Categoria da CNH" htmlFor="cnhCategoria" error={err('habilitacoes.cnhCategoria')}>
          <Input
            id="cnhCategoria"
            value={form.habilitacoes.cnhCategoria}
            onChange={(event) => setNested('habilitacoes', 'cnhCategoria', event.target.value.toUpperCase())}
            maxLength={5}
          />
        </Field>
        <Field label="Validade da CNH" htmlFor="cnhValidade" error={err('habilitacoes.cnhValidade')}>
          <Input
            id="cnhValidade"
            type="date"
            value={form.habilitacoes.cnhValidade}
            onChange={(event) => setNested('habilitacoes', 'cnhValidade', event.target.value)}
          />
        </Field>
        <Field
          label="Armamentos habilitados"
          htmlFor="armamentos"
          className="sm:col-span-2"
          hint="Digite e toque em + (ex.: Pistola .40, Fuzil 5.56)"
        >
          <TagInput
            id="armamentos"
            value={form.habilitacoes.armamentos}
            onChange={(value) => setNested('habilitacoes', 'armamentos', value)}
            suggestions={sugestoes.armamentos}
            placeholder="Adicionar armamento"
          />
        </Field>
      </Section>

      <Card>
        <CardHeader>
          <CardTitle>Interesses e instrutoria</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-medium">Áreas de interesse</p>
            <ChipToggleGroup
              label="Áreas de interesse"
              options={AREA_OPTIONS}
              value={form.interesses}
              onChange={(value) => set('interesses', value)}
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Pode atuar como instrutor em</p>
            <ChipToggleGroup
              label="Áreas de instrutoria"
              options={AREA_OPTIONS}
              value={form.instrutorAreas}
              onChange={(value) => set('instrutorAreas', value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cursos externos</CardTitle>
          <CardDescription>Cursos feitos fora da CIPE. Os da CIPE entram pelas turmas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {form.cursosExternos.map((curso, index) => (
            <div key={curso.id} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
              <Field
                label="Curso"
                htmlFor={`curso-${curso.id}-nome`}
                error={err(`cursosExternos.${index}.nome`)}
                className="sm:col-span-2"
              >
                <Input
                  id={`curso-${curso.id}-nome`}
                  value={curso.nome}
                  onChange={(event) => updateCurso(curso.id, 'nome', event.target.value)}
                />
              </Field>
              <Field
                label="Instituição"
                htmlFor={`curso-${curso.id}-instituicao`}
                error={err(`cursosExternos.${index}.instituicao`)}
                className="sm:col-span-2"
              >
                <Input
                  id={`curso-${curso.id}-instituicao`}
                  value={curso.instituicao}
                  onChange={(event) => updateCurso(curso.id, 'instituicao', event.target.value)}
                />
              </Field>
              <Field
                label="Carga horária (h)"
                htmlFor={`curso-${curso.id}-ch`}
                error={err(`cursosExternos.${index}.cargaHoraria`)}
              >
                <Input
                  id={`curso-${curso.id}-ch`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={curso.cargaHoraria}
                  onChange={(event) => updateCurso(curso.id, 'cargaHoraria', event.target.value)}
                />
              </Field>
              <Field label="Conclusão" htmlFor={`curso-${curso.id}-conclusao`}>
                <Input
                  id={`curso-${curso.id}-conclusao`}
                  type="date"
                  value={curso.conclusao}
                  onChange={(event) => updateCurso(curso.id, 'conclusao', event.target.value)}
                />
              </Field>
              <Field label="Nº do certificado" htmlFor={`curso-${curso.id}-certificado`}>
                <Input
                  id={`curso-${curso.id}-certificado`}
                  value={curso.certificadoNumero}
                  onChange={(event) => updateCurso(curso.id, 'certificadoNumero', event.target.value)}
                />
              </Field>
              <div className="flex items-end">
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() =>
                    set(
                      'cursosExternos',
                      form.cursosExternos.filter((item) => item.id !== curso.id)
                    )
                  }
                >
                  <Trash2 className="h-4 w-4" />
                  Remover curso
                </Button>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              set('cursosExternos', [
                ...form.cursosExternos,
                { id: novoId(), nome: '', instituicao: '', cargaHoraria: '', conclusao: '', certificadoNumero: '' },
              ])
            }
          >
            <Plus className="h-4 w-4" />
            Adicionar curso externo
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
            rows={4}
            value={form.observacoes}
            onChange={(event) => set('observacoes', event.target.value)}
          />
          {err('observacoes') && <p className="mt-1.5 text-sm text-destructive" role="alert">{err('observacoes')}</p>}
        </CardContent>
      </Card>

      <div className="sticky bottom-20 z-10 flex gap-2 lg:bottom-4">
        <Button type="button" variant="outline" size="lg" className="flex-1 bg-card" onClick={() => router.back()}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" className="flex-[2]" disabled={pending || processandoFoto}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isEdit ? 'Salvar alterações' : 'Cadastrar ficha'}
        </Button>
      </div>
    </form>
  )
}

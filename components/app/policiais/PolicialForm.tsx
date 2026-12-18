'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Camera, CheckCircle2, Loader2, Plus, Save, Send, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldSelect } from '@/components/app/FieldSelect'
import { FormField, FormSection } from '@/components/app/FormField'
import { TagInput } from '@/components/app/TagInput'
import { FotoPolicial } from './FotoPolicial'
import { CursosInteresseEditor } from './CursosInteresseEditor'
import type { CursoInteresseOpcao } from '@/actions/curso-interesse-actions'
import { createPolicialAction, updatePolicialAction, type FichaInicial } from '@/actions/policial-actions'
import { aprovarPreCadastroAction, enviarPreCadastroAction } from '@/actions/pre-cadastro-actions'
import { atualizacaoCadastroSchema, PATENTE_OPTIONS, policialSchema, preCadastroSchema } from '@/lib/validation'
import { rotuloCursoInteresse } from '@/components/app/cursos/curso-interesse'
import {
  type CursoSugerido,
  ESCOLARIDADE_OPTIONS,
  MAX_CONTATOS_EMERGENCIA,
  SEXO_OPTIONS,
  SITUACAO_OPTIONS,
  TIPO_SANGUINEO_OPTIONS,
} from '@/lib/domain'
import { compressImage } from '@/lib/utils'
import { formatCpf } from '@/lib/cpf'
import { toDateInput, toMonthInput } from '@/lib/format'

type CursoExternoForm = {
  id: string
  origem: string
  nome: string
  instituicao: string
  cargaHoraria: string
  conclusao: string
  certificadoNumero: string
}

type ContatoEmergenciaForm = {
  id: string
  nome: string
  parentesco: string
  telefone: string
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
  nivelamentoCipe: string
  pelotao: string
  funcao: string
  contato: { telefone: string; email: string; cidade: string; bairro: string }
  contatosEmergencia: ContatoEmergenciaForm[]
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
  cursosExternos: CursoExternoForm[]
  cursosInteresse: string[]
  cursosSugeridos: CursoSugerido[]
  observacoes: string
}

const PATENTE_ITEMS = PATENTE_OPTIONS.map((value) => ({ value, label: value }))
const TIPO_SANGUINEO_ITEMS = TIPO_SANGUINEO_OPTIONS.map((value) => ({ value, label: value }))
const MES_ATUAL = new Date().toISOString().slice(0, 7)
const ORIGEM_OUTRO = 'outro'

type CursoCatalogo = Pick<CursoInteresseOpcao, '_id' | 'nome' | 'sigla' | 'instituicao'>

function nomeDoCatalogo(curso: CursoCatalogo) {
  return curso.sigla ? `${curso.sigla} · ${curso.nome}` : curso.nome
}

function origemDoCurso(curso: { nome: string; instituicao: string }, catalogo: CursoCatalogo[]) {
  const mesmo = (a: string, b: string) => a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR')
  const encontrado = catalogo.find(
    (opcao) => mesmo(nomeDoCatalogo(opcao), curso.nome) && mesmo(opcao.instituicao, curso.instituicao)
  )
  return encontrado?._id ?? ORIGEM_OUTRO
}

function novoId() {
  return Math.random().toString(36).slice(2, 10)
}

function fromPolicial(policial: FichaInicial | undefined, catalogo: CursoCatalogo[]): FormState {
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
    nivelamentoCipe: toMonthInput(policial?.nivelamentoCipe),
    pelotao: policial?.pelotao ?? '',
    funcao: policial?.funcao ?? '',
    contato: {
      telefone: policial?.contato?.telefone ?? '',
      email: policial?.contato?.email ?? '',
      cidade: policial?.contato?.cidade ?? '',
      bairro: policial?.contato?.bairro ?? '',
    },
    contatosEmergencia: (policial?.contatosEmergencia ?? []).map((contato) => ({ id: novoId(), ...contato })),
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
    cursosExternos: (policial?.cursosExternos ?? []).map((curso) => ({
      id: curso.id,
      origem: origemDoCurso(curso, catalogo),
      nome: curso.nome,
      instituicao: curso.instituicao,
      cargaHoraria: curso.cargaHoraria ? String(curso.cargaHoraria) : '',
      conclusao: toDateInput(curso.conclusao),
      certificadoNumero: curso.certificadoNumero ?? '',
    })),
    cursosInteresse: policial?.cursosInteresse ?? [],
    cursosSugeridos: policial?.cursosSugeridos ?? [],
    observacoes: policial?.observacoes ?? '',
  }
}

function toPayload(state: FormState, comSugestoes: boolean) {
  const { cursosSugeridos, ...resto } = state
  return {
    ...resto,
    ...(comSugestoes ? { cursosSugeridos } : {}),
    cursosExternos: state.cursosExternos.map(({ origem, ...curso }) => ({
      ...curso,
      nome: origem ? curso.nome : '',
      cargaHoraria: origem === ORIGEM_OUTRO && curso.cargaHoraria ? Number(curso.cargaHoraria) : '',
      certificadoNumero: origem === ORIGEM_OUTRO ? curso.certificadoNumero : '',
    })),
  }
}

export type IdentificacaoCadastro = { matricula: string; nomeCompleto: string; nomeGuerra: string; patente: string }

export type PolicialFormVariante =
  | {
      tipo: 'publico'
      codigo: string
      identificacao: IdentificacaoCadastro
      atualizacao: boolean
      onTrocarMatricula: () => void
    }
  | { tipo: 'aprovacao'; preCadastroId: string; atualizacao?: { fotoEnviada: boolean; fotoAtualId?: string } }

interface PolicialFormProps {
  policial?: FichaInicial
  sugestoes: { pelotoes: string[]; funcoes: string[]; armamentos: string[] }
  cursosInteresseOpcoes: CursoInteresseOpcao[]
  variante?: PolicialFormVariante
}

export function PolicialForm({ policial, sugestoes, cursosInteresseOpcoes, variante }: PolicialFormProps) {
  const router = useRouter()
  const publico = variante?.tipo === 'publico'
  const atualizacaoPublica = variante?.tipo === 'publico' && variante.atualizacao
  const revisaoAtualizacao = variante?.tipo === 'aprovacao' ? variante.atualizacao : undefined
  const isEdit = !!policial && !variante
  const [aceite, setAceite] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const iscaRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<FormState>(() => ({
    ...fromPolicial(policial, cursosInteresseOpcoes.filter((opcao) => opcao.ativo)),
    ...(variante?.tipo === 'publico' ? variante.identificacao : {}),
    ...(atualizacaoPublica ? { situacao: '' } : {}),
  }))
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

  const setNested = <K extends 'contato' | 'formacao' | 'saude' | 'habilitacoes'>(
    key: K,
    field: keyof FormState[K],
    value: FormState[K][keyof FormState[K]]
  ) => setForm((current) => ({ ...current, [key]: { ...current[key], [field]: value } }))

  const updateCurso = (id: string, field: keyof CursoExternoForm, value: string) =>
    set(
      'cursosExternos',
      form.cursosExternos.map((curso) => (curso.id === id ? { ...curso, [field]: value } : curso))
    )

  const catalogoAtivo = cursosInteresseOpcoes.filter((opcao) => opcao.ativo)
  const opcoesCursoRealizado = [
    ...catalogoAtivo.map((opcao) => ({ value: opcao._id, label: rotuloCursoInteresse(opcao) })),
    { value: ORIGEM_OUTRO, label: 'Outro curso (não listado)' },
  ]

  const escolherOrigem = (id: string, origem: string) => {
    const opcao = cursosInteresseOpcoes.find((item) => item._id === origem)
    set(
      'cursosExternos',
      form.cursosExternos.map((curso) => {
        if (curso.id !== id) return curso
        if (opcao) {
          return {
            ...curso,
            origem,
            nome: nomeDoCatalogo(opcao),
            instituicao: opcao.instituicao,
            cargaHoraria: '',
            certificadoNumero: '',
          }
        }
        if (curso.origem && curso.origem !== ORIGEM_OUTRO) return { ...curso, origem, nome: '', instituicao: '' }
        return { ...curso, origem }
      })
    )
  }

  const updateContato = (id: string, field: keyof ContatoEmergenciaForm, value: string) =>
    set(
      'contatosEmergencia',
      form.contatosEmergencia.map((contato) => (contato.id === id ? { ...contato, [field]: value } : contato))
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
    const payload = toPayload(form, !!variante)
    const parsed = (
      atualizacaoPublica ? atualizacaoCadastroSchema : variante ? preCadastroSchema : policialSchema
    ).safeParse(payload)
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.')
        if (!next[path]) next[path] = issue.message
      }
      if (publico && !aceite) next.aceite = 'Confirme a declaração para enviar'
      setErrors(next)
      toast.error('Revise os campos destacados')
      const first = document.querySelector('[role="alert"]')
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    if (publico && !aceite) {
      setErrors({ aceite: 'Confirme a declaração para enviar' })
      toast.error('Confirme a declaração para enviar')
      return
    }
    setErrors({})

    const formData = new FormData()
    formData.set('dados', JSON.stringify(payload))
    if (fotoFile) formData.set('foto', fotoFile)
    if (removerFoto) formData.set('removerFoto', '1')
    if (publico) {
      formData.set('aceite', '1')
      formData.set('site', iscaRef.current?.value ?? '')
    }

    startTransition(async () => {
      if (variante?.tipo === 'publico') {
        const res = await enviarPreCadastroAction(variante.codigo, formData)
        if ('error' in res) {
          toast.error(res.error)
          return
        }
        setEnviado(true)
        window.scrollTo({ top: 0 })
        return
      }
      const res =
        variante?.tipo === 'aprovacao'
          ? await aprovarPreCadastroAction(variante.preCadastroId, formData)
          : isEdit
            ? await updatePolicialAction(policial!._id, formData)
            : await createPolicialAction(formData)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(
        revisaoAtualizacao
          ? 'Atualização aprovada'
          : variante
            ? 'Pré-cadastro aprovado'
            : isEdit ? 'Ficha atualizada' : 'Ficha cadastrada')
      router.push(`/policiais/${res.id}`)
      router.refresh()
    })
  }

  if (enviado) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <CheckCircle2 className="h-12 w-12 text-primary" />
          <p className="font-heading text-2xl font-semibold">{atualizacaoPublica ? 'Atualização enviada!' : 'Ficha enviada!'}</p>
          <p className="max-w-sm text-muted-foreground">
            {atualizacaoPublica
              ? 'A Coordenação de Instrução vai revisar a atualização. Depois da revisão, você pode enviar outra por este mesmo link.'
              : 'A Coordenação de Instrução vai revisar seus dados. Se precisar corrigir algo, procure a coordenação.'}
          </p>
        </CardContent>
      </Card>
    )
  }

  const descartaEnviada = !!revisaoAtualizacao?.fotoEnviada
  const fotoAtual = removerFoto
    ? descartaEnviada
      ? revisaoAtualizacao?.fotoAtualId
      : undefined
    : policial?.fotoId
  const temFoto = !!fotoPreview || !!fotoAtual
  const podeRemoverFoto = !!fotoPreview || (!removerFoto && !!fotoAtual)

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {atualizacaoPublica && (
        <Card>
          <CardHeader>
            <CardTitle>Atualização da ficha</CardTitle>
            <CardDescription>
              Você já tem ficha. Preencha só o que mudou: o que ficar em branco continua como está.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Por segurança, os dados já gravados não aparecem aqui.</li>
              <li>Armamentos, cursos e observações informados são somados aos que você já tem.</li>
              <li>Contatos de emergência informados substituem os atuais: preencha todos.</li>
              <li>Para apagar uma informação, procure a Coordenação de Instrução.</li>
            </ul>
          </CardContent>
        </Card>
      )}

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
            {podeRemoverFoto && (
              <Button type="button" variant="ghost" onClick={handleRemoverFoto}>
                <X className="h-4 w-4" />
                {descartaEnviada ? 'Descartar foto enviada' : 'Remover foto'}
              </Button>
            )}
            <p className="text-sm font-medium">Foto Fardado com Uniforme C4, Sem Cobertura e Sem Colete</p>
            <p className="text-xs text-muted-foreground">A foto é reduzida automaticamente antes de enviar.</p>
          </div>
        </CardContent>
      </Card>

      <FormSection title="Identificação">
        <FormField label="Matrícula" htmlFor="matricula" error={err('matricula')}>
          {variante?.tipo === 'publico' ? (
            <div className="flex gap-2">
              <Input id="matricula" value={form.matricula} readOnly className="bg-muted" />
              <Button type="button" variant="outline" onClick={variante.onTrocarMatricula}>
                Trocar
              </Button>
            </div>
          ) : (
            <Input
              id="matricula"
              value={form.matricula}
              onChange={(event) => set('matricula', event.target.value)}
              autoComplete="off"
              inputMode="numeric"
            />
          )}
        </FormField>
        <FormField label="Patente" htmlFor="patente" error={err('patente')}>
          <FieldSelect
            id="patente"
            value={form.patente}
            onValueChange={(value) => set('patente', value)}
            options={PATENTE_ITEMS}
            emptyLabel="Selecione"
          />
        </FormField>
        <FormField label="Nome completo" htmlFor="nomeCompleto" error={err('nomeCompleto')} className="sm:col-span-2">
          <Input
            id="nomeCompleto"
            value={form.nomeCompleto}
            onChange={(event) => set('nomeCompleto', event.target.value)}
            autoComplete="off"
          />
        </FormField>
        <FormField label="Nome de guerra" htmlFor="nomeGuerra" error={err('nomeGuerra')}>
          <Input
            id="nomeGuerra"
            value={form.nomeGuerra}
            onChange={(event) => set('nomeGuerra', event.target.value)}
            autoComplete="off"
            className="uppercase"
          />
        </FormField>
        <FormField label="CPF" htmlFor="cpf" error={err('cpf')} hint="Opcional">
          <Input
            id="cpf"
            value={form.cpf}
            onChange={(event) => set('cpf', event.target.value)}
            onBlur={() => set('cpf', formatCpf(form.cpf))}
            inputMode="numeric"
            autoComplete="off"
          />
        </FormField>
        <FormField label="Data de nascimento" htmlFor="dataNascimento" error={err('dataNascimento')}>
          <Input
            id="dataNascimento"
            type="date"
            value={form.dataNascimento}
            onChange={(event) => set('dataNascimento', event.target.value)}
          />
        </FormField>
        <FormField label="Sexo" htmlFor="sexo">
          <FieldSelect
            id="sexo"
            value={form.sexo}
            onValueChange={(value) => set('sexo', value)}
            options={SEXO_OPTIONS}
            emptyLabel="Não informado"
          />
        </FormField>
        <FormField label="Tipo sanguíneo" htmlFor="tipoSanguineo">
          <FieldSelect
            id="tipoSanguineo"
            value={form.tipoSanguineo}
            onValueChange={(value) => set('tipoSanguineo', value)}
            options={TIPO_SANGUINEO_ITEMS}
            emptyLabel="Não informado"
          />
        </FormField>
      </FormSection>

      <FormSection title="Situação funcional">
        <FormField label="Situação" htmlFor="situacao" error={err('situacao')}>
          <FieldSelect
            id="situacao"
            value={form.situacao}
            onValueChange={(value) => set('situacao', value)}
            options={SITUACAO_OPTIONS}
            emptyLabel={atualizacaoPublica ? 'Manter a atual' : undefined}
          />
        </FormField>
        <FormField label="Pelotão / equipe" htmlFor="pelotao">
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
        </FormField>
        <FormField label="Função" htmlFor="funcao">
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
        </FormField>
        <FormField label="Inclusão na PMBA" htmlFor="dataInclusaoPmba" error={err('dataInclusaoPmba')}>
          <Input
            id="dataInclusaoPmba"
            type="date"
            value={form.dataInclusaoPmba}
            onChange={(event) => set('dataInclusaoPmba', event.target.value)}
          />
        </FormField>
        <FormField label="Apresentação na CIPE" htmlFor="dataApresentacaoCipe" error={err('dataApresentacaoCipe')}>
          <Input
            id="dataApresentacaoCipe"
            type="date"
            value={form.dataApresentacaoCipe}
            onChange={(event) => set('dataApresentacaoCipe', event.target.value)}
          />
        </FormField>
        <FormField
          label="Nivelamento na CIPE"
          htmlFor="nivelamentoCipe"
          error={err('nivelamentoCipe')}
          hint="Mês e ano; só se já foi nivelado pela companhia"
        >
          <Input
            id="nivelamentoCipe"
            type="month"
            min="1980-01"
            max={MES_ATUAL}
            placeholder="aaaa-mm"
            value={form.nivelamentoCipe}
            onChange={(event) => set('nivelamentoCipe', event.target.value)}
          />
        </FormField>
      </FormSection>

      <FormSection title="Contato">
        <FormField label="Telefone" htmlFor="telefone" error={err('contato.telefone')}>
          <Input
            id="telefone"
            type="tel"
            value={form.contato.telefone}
            onChange={(event) => setNested('contato', 'telefone', event.target.value)}
            autoComplete="off"
          />
        </FormField>
        <FormField label="Email" htmlFor="email" error={err('contato.email')}>
          <Input
            id="email"
            type="email"
            value={form.contato.email}
            onChange={(event) => setNested('contato', 'email', event.target.value)}
            autoComplete="off"
          />
        </FormField>
        <FormField label="Cidade" htmlFor="cidade">
          <Input
            id="cidade"
            value={form.contato.cidade}
            onChange={(event) => setNested('contato', 'cidade', event.target.value)}
          />
        </FormField>
        <FormField label="Bairro" htmlFor="bairro">
          <Input
            id="bairro"
            value={form.contato.bairro}
            onChange={(event) => setNested('contato', 'bairro', event.target.value)}
          />
        </FormField>
      </FormSection>

      <Card>
        <CardHeader>
          <CardTitle>Contatos de emergência</CardTitle>
          <CardDescription>Até {MAX_CONTATOS_EMERGENCIA} contatos, do primeiro a ser acionado ao último.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {form.contatosEmergencia.map((contato, index) => (
            <div key={contato.id} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
              <FormField
                label={`Nome (${index + 1}º contato)`}
                htmlFor={`contato-${contato.id}-nome`}
                error={err(`contatosEmergencia.${index}.nome`)}
                className="sm:col-span-2"
              >
                <Input
                  id={`contato-${contato.id}-nome`}
                  value={contato.nome}
                  onChange={(event) => updateContato(contato.id, 'nome', event.target.value)}
                />
              </FormField>
              <FormField
                label="Parentesco"
                htmlFor={`contato-${contato.id}-parentesco`}
                error={err(`contatosEmergencia.${index}.parentesco`)}
              >
                <Input
                  id={`contato-${contato.id}-parentesco`}
                  value={contato.parentesco}
                  onChange={(event) => updateContato(contato.id, 'parentesco', event.target.value)}
                />
              </FormField>
              <FormField
                label="Telefone"
                htmlFor={`contato-${contato.id}-telefone`}
                error={err(`contatosEmergencia.${index}.telefone`)}
              >
                <Input
                  id={`contato-${contato.id}-telefone`}
                  type="tel"
                  value={contato.telefone}
                  onChange={(event) => updateContato(contato.id, 'telefone', event.target.value)}
                />
              </FormField>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() =>
                    set(
                      'contatosEmergencia',
                      form.contatosEmergencia.filter((item) => item.id !== contato.id)
                    )
                  }
                >
                  <Trash2 className="h-4 w-4" />
                  Remover contato
                </Button>
              </div>
            </div>
          ))}
          {err('contatosEmergencia') && (
            <p className="text-sm text-destructive" role="alert">
              {err('contatosEmergencia')}
            </p>
          )}
          {form.contatosEmergencia.length < MAX_CONTATOS_EMERGENCIA && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                set('contatosEmergencia', [
                  ...form.contatosEmergencia,
                  { id: novoId(), nome: '', parentesco: '', telefone: '' },
                ])
              }
            >
              <Plus className="h-4 w-4" />
              Adicionar contato de emergência
            </Button>
          )}
        </CardContent>
      </Card>

      <FormSection title="Formação">
        <FormField label="Escolaridade" htmlFor="escolaridade">
          <FieldSelect
            id="escolaridade"
            value={form.formacao.escolaridade}
            onValueChange={(value) => setNested('formacao', 'escolaridade', value)}
            options={ESCOLARIDADE_OPTIONS}
            emptyLabel="Não informada"
          />
        </FormField>
        <FormField label="Curso superior" htmlFor="cursoSuperior">
          <Input
            id="cursoSuperior"
            value={form.formacao.cursoSuperior}
            onChange={(event) => setNested('formacao', 'cursoSuperior', event.target.value)}
          />
        </FormField>
      </FormSection>

      <FormSection title="Saúde" description="Dado sensível: preencha apenas o necessário para a instrução.">
        <FormField label="Operadora do plano" htmlFor="planoOperadora">
          <Input
            id="planoOperadora"
            value={form.saude.planoOperadora}
            onChange={(event) => setNested('saude', 'planoOperadora', event.target.value)}
          />
        </FormField>
        <FormField label="Plano" htmlFor="planoNome">
          <Input
            id="planoNome"
            value={form.saude.planoNome}
            onChange={(event) => setNested('saude', 'planoNome', event.target.value)}
          />
        </FormField>
        <FormField label="Número da carteirinha" htmlFor="planoCarteira">
          <Input
            id="planoCarteira"
            value={form.saude.planoCarteira}
            onChange={(event) => setNested('saude', 'planoCarteira', event.target.value)}
            autoComplete="off"
          />
        </FormField>
        <FormField label="Validade do plano" htmlFor="planoValidade" error={err('saude.planoValidade')}>
          <Input
            id="planoValidade"
            type="date"
            value={form.saude.planoValidade}
            onChange={(event) => setNested('saude', 'planoValidade', event.target.value)}
          />
        </FormField>
        <FormField label="Alergias" htmlFor="alergias" className="sm:col-span-2" error={err('saude.alergias')}>
          <Textarea
            id="alergias"
            rows={2}
            value={form.saude.alergias}
            onChange={(event) => setNested('saude', 'alergias', event.target.value)}
          />
        </FormField>
        <FormField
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
        </FormField>
      </FormSection>

      <FormSection title="Habilitações">
        <FormField label="Categoria da CNH" htmlFor="cnhCategoria" error={err('habilitacoes.cnhCategoria')}>
          <Input
            id="cnhCategoria"
            value={form.habilitacoes.cnhCategoria}
            onChange={(event) => setNested('habilitacoes', 'cnhCategoria', event.target.value.toUpperCase())}
            maxLength={5}
          />
        </FormField>
        <FormField label="Validade da CNH" htmlFor="cnhValidade" error={err('habilitacoes.cnhValidade')}>
          <Input
            id="cnhValidade"
            type="date"
            value={form.habilitacoes.cnhValidade}
            onChange={(event) => setNested('habilitacoes', 'cnhValidade', event.target.value)}
          />
        </FormField>
        <FormField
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
        </FormField>
      </FormSection>

      <Card>
        <CardHeader>
          <CardTitle>Cursos já realizados</CardTitle>
          <CardDescription>
            Cursos que o policial já concluiu na PMBA ou em outras instituições. Escolha da lista ou, se não
            encontrar, use &quot;Outro curso&quot;. Os da CIPE entram pelas turmas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {form.cursosExternos.map((curso, index) => (
            <div key={curso.id} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
              <FormField
                label="Curso"
                htmlFor={`curso-${curso.id}-origem`}
                error={curso.origem ? undefined : err(`cursosExternos.${index}.nome`)}
                className="sm:col-span-2"
              >
                <FieldSelect
                  id={`curso-${curso.id}-origem`}
                  value={curso.origem}
                  onValueChange={(origem) => escolherOrigem(curso.id, origem)}
                  options={opcoesCursoRealizado}
                  emptyLabel="Escolha um curso"
                />
              </FormField>
              {curso.origem === ORIGEM_OUTRO ? (
                <>
                  <FormField
                    label="Nome do curso"
                    htmlFor={`curso-${curso.id}-nome`}
                    error={err(`cursosExternos.${index}.nome`)}
                    className="sm:col-span-2"
                  >
                    <Input
                      id={`curso-${curso.id}-nome`}
                      value={curso.nome}
                      onChange={(event) => updateCurso(curso.id, 'nome', event.target.value)}
                    />
                  </FormField>
                  <FormField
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
                  </FormField>
                </>
              ) : (
                curso.origem && (
                  <p className="text-sm text-muted-foreground sm:col-span-2">
                    {curso.nome} · {curso.instituicao}
                  </p>
                )
              )}
              {curso.origem === ORIGEM_OUTRO && (
                <FormField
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
                </FormField>
              )}
              {curso.origem && (
                <FormField label="Conclusão" htmlFor={`curso-${curso.id}-conclusao`}>
                  <Input
                    id={`curso-${curso.id}-conclusao`}
                    type="date"
                    value={curso.conclusao}
                    onChange={(event) => updateCurso(curso.id, 'conclusao', event.target.value)}
                  />
                </FormField>
              )}
              {curso.origem === ORIGEM_OUTRO && (
                <FormField label="Nº do certificado" htmlFor={`curso-${curso.id}-certificado`}>
                  <Input
                    id={`curso-${curso.id}-certificado`}
                    value={curso.certificadoNumero}
                    onChange={(event) => updateCurso(curso.id, 'certificadoNumero', event.target.value)}
                  />
                </FormField>
              )}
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
                {
                  id: novoId(),
                  origem: '',
                  nome: '',
                  instituicao: '',
                  cargaHoraria: '',
                  conclusao: '',
                  certificadoNumero: '',
                },
              ])
            }
          >
            <Plus className="h-4 w-4" />
            Adicionar curso realizado
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cursos de interesse</CardTitle>
          <CardDescription>
            Cursos da PMBA ou de outras instituições que ele quer fazer, do que mais quer (1º) ao que menos quer.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CursosInteresseEditor
            value={form.cursosInteresse}
            onChange={(value) => set('cursosInteresse', value)}
            opcoes={cursosInteresseOpcoes}
            error={err('cursosInteresse')}
            permitirCadastro={!publico}
            sugeridos={form.cursosSugeridos}
            onSugeridosChange={(value) => set('cursosSugeridos', value)}
            modoSugestao={publico ? 'enviar' : variante?.tipo === 'aprovacao' ? 'validar' : undefined}
          />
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

      {publico && (
        <Card>
          <CardContent className="space-y-2">
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="site">Não preencha este campo</label>
              <input ref={iscaRef} id="site" name="site" type="text" tabIndex={-1} autoComplete="off" />
            </div>
            <label htmlFor="aceite" className="flex min-h-11 cursor-pointer items-start gap-3">
              <Checkbox
                id="aceite"
                checked={aceite}
                onCheckedChange={(checked) => setAceite(checked === true)}
                className="mt-1 size-5"
              />
              <span className="text-base">
                Declaro que as informações são verdadeiras e autorizo o uso delas pela Coordenação de Instrução da
                CIPE Polo Industrial.
              </span>
            </label>
            {err('aceite') && (
              <p className="text-sm text-destructive" role="alert">
                {err('aceite')}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className={publico ? 'sticky bottom-4 z-10 flex gap-2' : 'sticky bottom-20 z-10 flex gap-2 lg:bottom-4'}>
        {!publico && (
          <Button type="button" variant="outline" size="lg" className="flex-1 bg-card" onClick={() => router.back()}>
            Cancelar
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-[2]" disabled={pending || processandoFoto}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : publico ? (
            <Send className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {publico
            ? atualizacaoPublica
              ? 'Enviar atualização'
              : 'Enviar ficha'
            : variante?.tipo === 'aprovacao'
              ? revisaoAtualizacao
                ? 'Aprovar atualização'
                : 'Aprovar ficha'
              : isEdit
                ? 'Salvar alterações'
                : 'Cadastrar ficha'}
        </Button>
      </div>
    </form>
  )
}

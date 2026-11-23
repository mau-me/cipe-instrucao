import { z } from 'zod'
import { onlyDigits, isValidCpf } from '@/lib/cpf'
import {
  AREA_VALUES,
  ESCOLARIDADE_VALUES,
  SITUACAO_VALUES,
  STATUS_PARTICIPACAO_VALUES,
  STATUS_TURMA_VALUES,
  TIPO_CAPACITACAO_VALUES,
  TIPO_SANGUINEO_VALUES,
} from '@/lib/domain'

export const PATENTE_OPTIONS = ['SD', 'CB', 'SGT', 'ST', 'ASP', 'TEN', 'CAP', 'MAJ', 'TEN CEL', 'CEL'] as const

const strongPassword = z
  .string()
  .min(8, 'Mínimo 8 caracteres')
  .regex(/[A-Z]/, 'Pelo menos 1 maiúscula')
  .regex(/[0-9]/, 'Pelo menos 1 número')

export const loginSchema = z.object({
  matricula: z.string().trim().min(1, 'Matrícula obrigatória'),
  password: z.string().nullish(),
})

export const setupPasswordSchema = z
  .object({
    password: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Senhas não conferem',
    path: ['confirmPassword'],
  })

export const createUserSchema = z.object({
  matricula: z.string().trim().min(1, 'Matrícula obrigatória').max(20).toUpperCase(),
  nome: z.string().trim().min(1, 'Nome obrigatório').max(120),
  patente: z.enum(PATENTE_OPTIONS, 'Patente obrigatória'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  role: z.enum(['admin', 'user']),
  isActive: z.boolean().default(true),
})

export const updateUserSchema = createUserSchema.partial().omit({ matricula: true })

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Senha atual obrigatória'),
    newPassword: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Senhas não conferem',
    path: ['confirmPassword'],
  })

export type LoginInput = z.infer<typeof loginSchema>
export type SetupPasswordInput = z.infer<typeof setupPasswordSchema>
export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres`)
    .optional()
    .transform((value) => (value ? value : undefined))

const optionalDate = z
  .union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')])
  .optional()
  .transform((value) => (value ? new Date(`${value}T12:00:00.000Z`) : undefined))

const optionalEnum = <T extends string>(values: readonly [T, ...T[]]) =>
  z
    .union([z.enum(values), z.literal('')])
    .optional()
    .transform((value) => (value ? (value as T) : undefined))

const optionalEmail = z
  .union([z.literal(''), z.string().trim().email('Email inválido')])
  .optional()
  .transform((value) => (value ? value.toLowerCase() : undefined))

export const cursoExternoSchema = z.object({
  id: z.string().min(1).max(40),
  nome: z.string().trim().min(2, 'Informe o nome do curso').max(150),
  instituicao: z.string().trim().min(2, 'Informe a instituição').max(150),
  cargaHoraria: z
    .union([z.number().int().min(1).max(5000), z.literal(''), z.null()])
    .optional()
    .transform((value) => (typeof value === 'number' ? value : undefined)),
  conclusao: optionalDate,
  certificadoNumero: optionalText(60),
})

export const policialSchema = z.object({
  matricula: z
    .string()
    .trim()
    .min(1, 'Matrícula obrigatória')
    .max(20)
    .transform((value) => value.toUpperCase().replace(/\s+/g, '')),
  nomeCompleto: z.string().trim().min(3, 'Nome completo obrigatório').max(150),
  nomeGuerra: z
    .string()
    .trim()
    .min(2, 'Nome de guerra obrigatório')
    .max(40)
    .transform((value) => value.toUpperCase()),
  patente: z.enum(PATENTE_OPTIONS, 'Patente obrigatória'),
  cpf: z
    .string()
    .optional()
    .transform((value) => (value ? onlyDigits(value) : undefined))
    .refine((value) => !value || isValidCpf(value), 'CPF inválido'),
  dataNascimento: optionalDate,
  sexo: optionalEnum(['M', 'F'] as const),
  tipoSanguineo: optionalEnum(TIPO_SANGUINEO_VALUES),
  situacao: z.enum(SITUACAO_VALUES, 'Situação obrigatória'),
  dataInclusaoPmba: optionalDate,
  dataApresentacaoCipe: optionalDate,
  pelotao: optionalText(60),
  funcao: optionalText(60),
  contato: z.object({
    telefone: optionalText(20),
    email: optionalEmail,
    cidade: optionalText(60),
    bairro: optionalText(60),
  }),
  contatoEmergencia: z
    .object({
      nome: optionalText(120),
      parentesco: optionalText(40),
      telefone: optionalText(20),
    })
    .transform((value) =>
      value.nome || value.telefone
        ? { nome: value.nome ?? '', parentesco: value.parentesco ?? '', telefone: value.telefone ?? '' }
        : undefined
    ),
  formacao: z.object({
    escolaridade: optionalEnum(ESCOLARIDADE_VALUES),
    cursoSuperior: optionalText(120),
  }),
  saude: z.object({
    planoOperadora: optionalText(80),
    planoNome: optionalText(80),
    planoCarteira: optionalText(40),
    planoValidade: optionalDate,
    alergias: optionalText(500),
    restricoes: optionalText(500),
  }),
  habilitacoes: z.object({
    cnhCategoria: optionalText(5),
    cnhValidade: optionalDate,
    armamentos: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  }),
  interesses: z.array(z.enum(AREA_VALUES)).max(20).default([]),
  instrutorAreas: z.array(z.enum(AREA_VALUES)).max(20).default([]),
  cursosExternos: z.array(cursoExternoSchema).max(100).default([]),
  observacoes: optionalText(2000),
})

export type PolicialInput = z.input<typeof policialSchema>
export type PolicialData = z.output<typeof policialSchema>

const optionalInt = (min: number, max: number) =>
  z
    .union([z.number().int('Use um número inteiro').min(min, `Mínimo ${min}`).max(max, `Máximo ${max}`), z.literal(''), z.null()])
    .optional()
    .transform((value) => (typeof value === 'number' ? value : undefined))

const optionalNumber = (min: number, max: number) =>
  z
    .union([z.number().min(min, `Mínimo ${min}`).max(max, `Máximo ${max}`), z.literal(''), z.null()])
    .optional()
    .transform((value) => (typeof value === 'number' ? value : undefined))

const requiredDate = z
  .string({ error: 'Data obrigatória' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data obrigatória')
  .transform((value) => new Date(`${value}T12:00:00.000Z`))

export const cursoSchema = z.object({
  nome: z.string().trim().min(3, 'Informe o nome do curso').max(150),
  sigla: optionalText(20).transform((value) => value?.toUpperCase()),
  tipo: z.enum(TIPO_CAPACITACAO_VALUES, 'Tipo obrigatório'),
  area: z.enum(AREA_VALUES, 'Área obrigatória'),
  cargaHorariaPadrao: optionalInt(1, 5000),
  reciclagemMeses: optionalInt(1, 240),
  ementa: optionalText(3000),
  ativo: z.boolean().default(true),
})

export const instrutorSchema = z.object({
  policialId: z
    .string()
    .optional()
    .transform((value) => (value ? value : undefined))
    .refine((value) => !value || /^[a-f0-9]{24}$/i.test(value), 'Instrutor inválido'),
  nome: z.string().trim().min(2, 'Informe o nome do instrutor').max(120),
})

export const turmaSchema = z
  .object({
    codigo: z
      .string()
      .trim()
      .min(1, 'Informe o código da turma')
      .max(20)
      .transform((value) => value.toUpperCase()),
    dataInicio: requiredDate,
    dataFim: optionalDate,
    local: optionalText(120),
    cargaHoraria: optionalInt(1, 5000),
    vagas: optionalInt(1, 1000),
    status: z.enum(STATUS_TURMA_VALUES, 'Status obrigatório'),
    instrutores: z.array(instrutorSchema).max(20).default([]),
    observacoes: optionalText(2000),
  })
  .refine((value) => !value.dataFim || value.dataFim >= value.dataInicio, {
    message: 'O término não pode ser antes do início',
    path: ['dataFim'],
  })
  .refine((value) => value.status !== 'concluida' || !!value.dataFim, {
    message: 'Turma concluída precisa da data de término',
    path: ['dataFim'],
  })

export const participacaoLinhaSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i, 'Participação inválida'),
  status: z.enum(STATUS_PARTICIPACAO_VALUES, 'Status inválido'),
  frequencia: optionalNumber(0, 100),
  nota: optionalNumber(0, 10),
  dataConclusao: optionalDate,
  certificadoNumero: optionalText(60),
  observacoes: optionalText(500),
})

export type CursoInput = z.input<typeof cursoSchema>
export type CursoData = z.output<typeof cursoSchema>
export type TurmaInput = z.input<typeof turmaSchema>
export type TurmaData = z.output<typeof turmaSchema>
export type ParticipacaoLinhaInput = z.input<typeof participacaoLinhaSchema>

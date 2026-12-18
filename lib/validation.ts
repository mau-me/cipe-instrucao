import { z } from 'zod'
import { onlyDigits, isValidCpf } from '@/lib/cpf'
import {
  AREA_VALUES,
  MAX_CONTATOS_EMERGENCIA,
  MAX_CURSOS_SUGERIDOS,
  SUGERIDO_PREFIXO,
  ESCOLARIDADE_VALUES,
  RESULTADO_TAF_VALUES,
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

const optionalMonth = z
  .union([z.literal(''), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Informe o mês e o ano')])
  .optional()
  .transform((value) => (value ? new Date(`${value}-01T12:00:00.000Z`) : undefined))

export const contatoEmergenciaSchema = z
  .object({
    nome: optionalText(120),
    parentesco: optionalText(40),
    telefone: optionalText(20),
  })
  .transform((value) =>
    value.nome || value.telefone
      ? { nome: value.nome ?? '', parentesco: value.parentesco ?? '', telefone: value.telefone ?? '' }
      : undefined
  )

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
  nivelamentoCipe: optionalMonth,
  pelotao: optionalText(60),
  funcao: optionalText(60),
  contato: z.object({
    telefone: optionalText(20),
    email: optionalEmail,
    cidade: optionalText(60),
    bairro: optionalText(60),
  }),
  contatosEmergencia: z
    .array(contatoEmergenciaSchema)
    .max(MAX_CONTATOS_EMERGENCIA, `Máximo de ${MAX_CONTATOS_EMERGENCIA} contatos de emergência`)
    .default([])
    .transform((contatos) => contatos.filter((contato): contato is NonNullable<typeof contato> => !!contato)),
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
  cursosExternos: z.array(cursoExternoSchema).max(100).default([]),
  cursosInteresse: z
    .array(z.string().regex(/^[a-f0-9]{24}$/i, 'Curso de interesse inválido'))
    .max(200, 'Máximo de 200 cursos de interesse')
    .refine((ids) => new Set(ids).size === ids.length, 'Há curso de interesse repetido')
    .default([]),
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

export const cursoInteresseSchema = z.object({
  nome: z.string().trim().min(2, 'Informe o nome do curso').max(150),
  sigla: optionalText(20).transform((value) => value?.toUpperCase()),
  instituicao: z.string().trim().min(2, 'Informe a instituição').max(120),
})

export type CursoInteresseData = z.output<typeof cursoInteresseSchema>

export const cursoSugeridoSchema = cursoInteresseSchema.extend({
  id: z.string().regex(/^[a-z0-9]{6,12}$/, 'Curso sugerido inválido'),
})

const ESCOLHA_PRE_CADASTRO = new RegExp(`^([a-f0-9]{24}|${SUGERIDO_PREFIXO}[a-z0-9]{6,12})$`, 'i')

const preCadastroCampos = policialSchema.extend({
  cursosInteresse: z
    .array(z.string().regex(ESCOLHA_PRE_CADASTRO, 'Curso de interesse inválido'))
    .max(200, 'Máximo de 200 cursos de interesse')
    .refine((ids) => new Set(ids).size === ids.length, 'Há curso de interesse repetido')
    .default([]),
  cursosSugeridos: z
    .array(cursoSugeridoSchema)
    .max(MAX_CURSOS_SUGERIDOS, `Sugira no máximo ${MAX_CURSOS_SUGERIDOS} cursos`)
    .default([]),
})

type EscolhasPreCadastro = { cursosInteresse: string[]; cursosSugeridos: { id: string }[] }

function conferirSugeridos(data: EscolhasPreCadastro, ctx: z.RefinementCtx) {
  const ids = new Set(data.cursosSugeridos.map((curso) => curso.id))
  data.cursosInteresse.forEach((escolha, index) => {
    if (escolha.startsWith(SUGERIDO_PREFIXO) && !ids.has(escolha.slice(SUGERIDO_PREFIXO.length))) {
      ctx.addIssue({ code: 'custom', path: ['cursosInteresse', index], message: 'Curso sugerido não encontrado' })
    }
  })
}

function descartarNaoEscolhidos<T extends EscolhasPreCadastro>(data: T): T {
  return {
    ...data,
    cursosSugeridos: data.cursosSugeridos.filter((curso) =>
      data.cursosInteresse.includes(`${SUGERIDO_PREFIXO}${curso.id}`)
    ),
  }
}

export const preCadastroSchema = preCadastroCampos
  .superRefine(conferirSugeridos)
  .transform((data) => descartarNaoEscolhidos(data))

export const atualizacaoCadastroSchema = preCadastroCampos
  .extend({ situacao: optionalEnum(SITUACAO_VALUES) })
  .superRefine(conferirSugeridos)
  .transform((data) => descartarNaoEscolhidos(data))

export type PreCadastroData = z.output<typeof preCadastroSchema>
export type AtualizacaoCadastroData = z.output<typeof atualizacaoCadastroSchema>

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

export const CHAVE_INDICE_REGEX = /^[a-z0-9_]{1,40}$/

export const tafConfigSchema = z
  .object({
    validadeMeses: z
      .number({ error: 'Informe a validade em meses' })
      .int('Use um número inteiro')
      .min(1, 'Mínimo 1 mês')
      .max(60, 'Máximo 60 meses'),
    indices: z
      .array(
        z.object({
          chave: z
            .string()
            .optional()
            .transform((value) => (value ? value : undefined))
            .refine((value) => !value || CHAVE_INDICE_REGEX.test(value), 'Índice inválido'),
          rotulo: z.string().trim().min(2, 'Informe o nome do índice').max(60),
          unidade: z.string().trim().min(1, 'Informe a unidade').max(15),
          ativo: z.boolean(),
        })
      )
      .max(30, 'Máximo de 30 índices'),
  })
  .refine(
    (value) => {
      const rotulos = value.indices.map((indice) => indice.rotulo.toLowerCase())
      return new Set(rotulos).size === rotulos.length
    },
    { message: 'Há dois índices com o mesmo nome', path: ['indices'] }
  )

const indiceValor = z
  .union([z.number().min(0, 'Valor negativo').max(100000, 'Valor muito alto'), z.literal(''), z.null()])
  .optional()

const indicesSchema = z
  .record(z.string().regex(CHAVE_INDICE_REGEX, 'Índice inválido'), indiceValor)
  .default({})
  .transform((value) =>
    Object.fromEntries(
      Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === 'number')
    )
  )

const dataAvaliacao = z
  .string({ error: 'Informe a data' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data')
  .transform((value) => new Date(`${value}T12:00:00.000Z`))
  .refine((value) => value.getTime() <= Date.now() + 24 * 60 * 60 * 1000, 'A data não pode ser no futuro')

export const avaliacaoSchema = z.object({
  data: dataAvaliacao,
  resultado: z.enum(RESULTADO_TAF_VALUES, 'Informe o resultado'),
  indices: indicesSchema,
  conceito: optionalText(40),
  avaliador: optionalText(120),
  observacoes: optionalText(1000),
})

export const avaliacaoLinhaLoteSchema = z.object({
  policialId: z.string().regex(/^[a-f0-9]{24}$/i, 'Policial inválido'),
  resultado: z.enum(RESULTADO_TAF_VALUES, 'Informe o resultado de todos'),
  indices: indicesSchema,
  observacoes: optionalText(1000),
})

export const avaliacaoLoteSchema = z.object({
  data: dataAvaliacao,
  avaliador: optionalText(120),
  linhas: z.array(avaliacaoLinhaLoteSchema).min(1, 'Adicione ao menos um policial').max(500),
})

export type TafConfigData = z.output<typeof tafConfigSchema>
export type AvaliacaoData = z.output<typeof avaliacaoSchema>

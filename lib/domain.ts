import type { ObjectId } from 'mongodb'

export const SITUACAO_OPTIONS = [
  { value: 'ativo', label: 'Ativo' },
  { value: 'ferias', label: 'Férias' },
  { value: 'licenca', label: 'Licença' },
  { value: 'afastado', label: 'Afastado' },
  { value: 'transferido', label: 'Transferido' },
  { value: 'reserva', label: 'Reserva' },
] as const

export const TIPO_SANGUINEO_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

export const ESCOLARIDADE_OPTIONS = [
  { value: 'medio', label: 'Ensino médio' },
  { value: 'superior_incompleto', label: 'Superior incompleto' },
  { value: 'superior', label: 'Superior completo' },
  { value: 'pos_graduacao', label: 'Pós-graduação' },
  { value: 'mestrado', label: 'Mestrado' },
  { value: 'doutorado', label: 'Doutorado' },
] as const

export const AREA_OPTIONS = [
  { value: 'tiro', label: 'Tiro policial' },
  { value: 'aph', label: 'Atendimento pré-hospitalar' },
  { value: 'abordagem', label: 'Abordagem e técnicas policiais' },
  { value: 'direcao', label: 'Direção operacional' },
  { value: 'motopatrulhamento', label: 'Motopatrulhamento' },
  { value: 'defesa_pessoal', label: 'Defesa pessoal' },
  { value: 'legislacao', label: 'Legislação e direitos humanos' },
  { value: 'gerenciamento_crise', label: 'Gerenciamento de crises' },
  { value: 'drone', label: 'Operação de drones' },
  { value: 'ensino', label: 'Instrutoria e ensino' },
  { value: 'outra', label: 'Outra' },
] as const

export const TIPO_CAPACITACAO_OPTIONS = [
  { value: 'curso', label: 'Curso' },
  { value: 'instrucao', label: 'Instrução' },
  { value: 'estagio', label: 'Estágio' },
  { value: 'treinamento', label: 'Treinamento' },
  { value: 'nivelamento', label: 'Nivelamento' },
  { value: 'palestra', label: 'Palestra' },
] as const

export const STATUS_TURMA_OPTIONS = [
  { value: 'planejada', label: 'Planejada' },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'concluida', label: 'Concluída' },
  { value: 'cancelada', label: 'Cancelada' },
] as const

export const STATUS_PARTICIPACAO_OPTIONS = [
  { value: 'inscrito', label: 'Inscrito' },
  { value: 'cursando', label: 'Cursando' },
  { value: 'concluido', label: 'Concluído' },
  { value: 'reprovado', label: 'Reprovado' },
  { value: 'desistente', label: 'Desistente' },
  { value: 'ausente', label: 'Ausente' },
] as const

export const RESULTADO_TAF_OPTIONS = [
  { value: 'apto', label: 'Apto' },
  { value: 'apto_restricao', label: 'Apto com restrição' },
  { value: 'inapto', label: 'Inapto' },
  { value: 'dispensado', label: 'Dispensado' },
] as const

export const TIPO_AVALIACAO_OPTIONS = [
  { value: 'taf', label: 'TAF' },
  { value: 'teste_aptidao', label: 'Teste de aptidão' },
  { value: 'outro', label: 'Outro' },
] as const

export const SEXO_OPTIONS = [
  { value: 'M', label: 'Masculino' },
  { value: 'F', label: 'Feminino' },
] as const

export type Situacao = (typeof SITUACAO_OPTIONS)[number]['value']
export type TipoSanguineo = (typeof TIPO_SANGUINEO_OPTIONS)[number]
export type Escolaridade = (typeof ESCOLARIDADE_OPTIONS)[number]['value']
export type Area = (typeof AREA_OPTIONS)[number]['value']
export type TipoCapacitacao = (typeof TIPO_CAPACITACAO_OPTIONS)[number]['value']
export type StatusTurma = (typeof STATUS_TURMA_OPTIONS)[number]['value']
export type StatusParticipacao = (typeof STATUS_PARTICIPACAO_OPTIONS)[number]['value']
export type ResultadoTaf = (typeof RESULTADO_TAF_OPTIONS)[number]['value']
export type TipoAvaliacao = (typeof TIPO_AVALIACAO_OPTIONS)[number]['value']

function valuesOf<T extends string>(options: readonly { value: T }[]) {
  return options.map((option) => option.value) as [T, ...T[]]
}

export const SITUACAO_VALUES = valuesOf(SITUACAO_OPTIONS)
export const ESCOLARIDADE_VALUES = valuesOf(ESCOLARIDADE_OPTIONS)
export const AREA_VALUES = valuesOf(AREA_OPTIONS)
export const TIPO_CAPACITACAO_VALUES = valuesOf(TIPO_CAPACITACAO_OPTIONS)
export const STATUS_TURMA_VALUES = valuesOf(STATUS_TURMA_OPTIONS)
export const STATUS_PARTICIPACAO_VALUES = valuesOf(STATUS_PARTICIPACAO_OPTIONS)
export const RESULTADO_TAF_VALUES = valuesOf(RESULTADO_TAF_OPTIONS)
export const TIPO_AVALIACAO_VALUES = valuesOf(TIPO_AVALIACAO_OPTIONS)
export const TIPO_SANGUINEO_VALUES = [...TIPO_SANGUINEO_OPTIONS] as [TipoSanguineo, ...TipoSanguineo[]]

export interface Auditoria {
  createdAt: Date
  createdBy: string
  updatedAt: Date
  updatedBy: string
}

export interface CursoExterno {
  id: string
  nome: string
  instituicao: string
  cargaHoraria?: number
  conclusao?: Date
  certificadoNumero?: string
}

export interface ContatoEmergencia {
  nome: string
  parentesco: string
  telefone: string
}

export const MAX_CONTATOS_EMERGENCIA = 3

export interface CursoSugerido {
  id: string
  nome: string
  sigla?: string
  instituicao: string
}

export const MAX_CURSOS_SUGERIDOS = 5
export const SUGERIDO_PREFIXO = 'sugerido:'

export interface PolicialDoc extends Auditoria {
  _id: ObjectId
  matricula: string
  nomeCompleto: string
  nomeGuerra: string
  patente: string
  cpf?: string
  dataNascimento?: Date
  sexo?: 'M' | 'F'
  tipoSanguineo?: TipoSanguineo
  fotoId?: ObjectId
  situacao: Situacao
  dataInclusaoPmba?: Date
  dataApresentacaoCipe?: Date
  nivelamentoCipe?: Date
  pelotao?: string
  funcao?: string
  contato: {
    telefone?: string
    email?: string
    cidade?: string
    bairro?: string
  }
  contatosEmergencia: ContatoEmergencia[]
  formacao: {
    escolaridade?: Escolaridade
    cursoSuperior?: string
  }
  saude: {
    planoOperadora?: string
    planoNome?: string
    planoCarteira?: string
    planoValidade?: Date
    alergias?: string
    restricoes?: string
  }
  habilitacoes: {
    cnhCategoria?: string
    cnhValidade?: Date
    armamentos: string[]
  }
  cursosExternos: CursoExterno[]
  cursosInteresse?: ObjectId[]
  ultimaAvaliacaoFisica?: {
    avaliacaoId: ObjectId
    data: Date
    resultado: ResultadoTaf
  }
  observacoes?: string
  arquivado: boolean
}

export interface AvaliacaoFisicaDoc extends Auditoria {
  _id: ObjectId
  policialId: ObjectId
  data: Date
  tipo: TipoAvaliacao
  resultado: ResultadoTaf
  indices: Record<string, number>
  conceito?: string
  avaliador?: string
  observacoes?: string
}

export interface CursoDoc extends Auditoria {
  _id: ObjectId
  nome: string
  sigla?: string
  tipo: TipoCapacitacao
  area: Area
  cargaHorariaPadrao?: number
  ementa?: string
  reciclagemMeses?: number
  ativo: boolean
}

export interface CursoInteresseDoc extends Auditoria {
  _id: ObjectId
  nome: string
  sigla?: string
  instituicao: string
  ativo: boolean
}

export interface TurmaDoc extends Auditoria {
  _id: ObjectId
  cursoId: ObjectId
  codigo: string
  dataInicio: Date
  dataFim?: Date
  local?: string
  cargaHoraria?: number
  instrutores: { policialId?: ObjectId; nome: string }[]
  vagas?: number
  status: StatusTurma
  observacoes?: string
}

export interface ParticipacaoDoc extends Auditoria {
  _id: ObjectId
  turmaId: ObjectId
  cursoId: ObjectId
  policialId: ObjectId
  status: StatusParticipacao
  frequencia?: number
  nota?: number
  dataConclusao?: Date
  validoAte?: Date
  certificadoNumero?: string
  observacoes?: string
}

export interface AuditLogDoc {
  _id: ObjectId
  at: Date
  by: string
  action: 'create' | 'update' | 'archive' | 'restore' | 'delete' | 'import' | 'approve' | 'reject'
  entity: 'policial' | 'avaliacao' | 'curso' | 'turma' | 'participacao' | 'usuario' | 'foto' | 'configuracao' | 'curso_interesse' | 'pre_cadastro'
  entityId: ObjectId | string
  fields?: string[]
}

export interface TafIndice {
  chave: string
  rotulo: string
  unidade: string
  ativo: boolean
  ordem: number
}

export interface TafConfigDoc {
  _id: 'taf'
  validadeMeses: number
  indices: TafIndice[]
  updatedAt?: Date
  updatedBy?: string
}

export interface CadastroPublicoConfigDoc {
  _id: 'cadastro_publico'
  ativo: boolean
  codigo?: string
  updatedAt?: Date
  updatedBy?: string
}

export const CADASTRO_PUBLICO_PADRAO: CadastroPublicoConfigDoc = { _id: 'cadastro_publico', ativo: false }

export const CADASTRO_POR_IP_HORA = 30
export const MAX_PRE_CADASTROS_PENDENTES = 300

export const TAF_CONFIG_PADRAO: TafConfigDoc = {
  _id: 'taf',
  validadeMeses: 12,
  indices: [
    { chave: 'corrida_12min', rotulo: 'Corrida 12 min', unidade: 'm', ativo: true, ordem: 1 },
    { chave: 'flexoes', rotulo: 'Flexão de braços', unidade: 'rep', ativo: true, ordem: 2 },
    { chave: 'abdominais', rotulo: 'Abdominal', unidade: 'rep', ativo: true, ordem: 3 },
    { chave: 'barra', rotulo: 'Barra fixa', unidade: 'rep', ativo: true, ordem: 4 },
  ],
}

export const IMPORTACAO_COLUNAS = [
  'matricula',
  'nome_completo',
  'nome_guerra',
  'patente',
  'cpf',
  'data_nascimento',
  'sexo',
  'tipo_sanguineo',
  'situacao',
  'pelotao',
  'funcao',
  'telefone',
  'email',
  'data_inclusao_pmba',
  'data_apresentacao_cipe',
] as const

import type { ObjectId } from 'mongodb'
import { formatCpf } from '@/lib/cpf'
import { formatDate, formatMesAno, optionLabel } from '@/lib/format'
import {
  ESCOLARIDADE_OPTIONS,
  SEXO_OPTIONS,
  SITUACAO_OPTIONS,
  type ContatoEmergencia,
  type CursoExterno,
  type PolicialDoc,
} from '@/lib/domain'
import type { AtualizacaoCadastroData } from '@/lib/validation'

type FichaComparavel = Omit<AtualizacaoCadastroData, 'cursosInteresse' | 'cursosSugeridos'> & {
  cursosInteresse: string[]
}

export type AlteracaoCadastro = { campo: string; rotulo: string; antes: string; depois: string }

const mesmoTexto = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR')

function omitir<T extends object, K extends keyof T>(objeto: T, chaves: K[]): Omit<T, K> {
  const copia = { ...objeto }
  for (const chave of chaves) delete copia[chave]
  return copia
}

function preencher<T extends object>(atual: T | undefined, novo: T): T {
  const resultado: Record<string, unknown> = { ...atual }
  for (const [chave, valor] of Object.entries(novo)) {
    if (valor !== undefined && valor !== null && valor !== '') resultado[chave] = valor
  }
  return resultado as T
}

function juntarArmamentos(atuais: string[], novos: string[]) {
  return [...atuais, ...novos.filter((novo) => !atuais.some((atual) => mesmoTexto(atual, novo)))]
}

function juntarCursos(atuais: CursoExterno[], novos: CursoExterno[]) {
  const resultado = [...atuais]
  for (const novo of novos) {
    const indice = resultado.findIndex(
      (curso) => mesmoTexto(curso.nome, novo.nome) && mesmoTexto(curso.instituicao, novo.instituicao)
    )
    if (indice >= 0) resultado[indice] = preencher(resultado[indice], { ...novo, id: resultado[indice].id })
    else resultado.push(novo)
  }
  return resultado
}

export function fichaComparavel(policial: PolicialDoc): FichaComparavel {
  const {
    matricula, nomeCompleto, nomeGuerra, patente, cpf, dataNascimento, sexo, tipoSanguineo, situacao,
    dataInclusaoPmba, dataApresentacaoCipe, nivelamentoCipe, pelotao, funcao, observacoes,
  } = policial
  return {
    matricula, nomeCompleto, nomeGuerra, cpf, dataNascimento, sexo, tipoSanguineo, situacao,
    dataInclusaoPmba, dataApresentacaoCipe, nivelamentoCipe, pelotao, funcao, observacoes,
    patente: patente as FichaComparavel['patente'],
    contato: { ...policial.contato } as FichaComparavel['contato'],
    contatosEmergencia: policial.contatosEmergencia ?? [],
    formacao: { ...policial.formacao } as FichaComparavel['formacao'],
    saude: { ...policial.saude } as FichaComparavel['saude'],
    habilitacoes: {
      ...policial.habilitacoes,
      armamentos: policial.habilitacoes?.armamentos ?? [],
    } as FichaComparavel['habilitacoes'],
    cursosExternos: (policial.cursosExternos ?? []) as FichaComparavel['cursosExternos'],
    cursosInteresse: (policial.cursosInteresse ?? []).map((id: ObjectId) => id.toString()),
  }
}

export function mesclarAtualizacao(atual: FichaComparavel, dados: AtualizacaoCadastroData): FichaComparavel {
  const novo = omitir(dados, ['cursosSugeridos'])
  const observacoes =
    novo.observacoes && atual.observacoes && !atual.observacoes.includes(novo.observacoes)
      ? `${atual.observacoes}\n\n${novo.observacoes}`
      : atual.observacoes || novo.observacoes
  return {
    ...preencher(atual, novo),
    matricula: atual.matricula,
    contato: preencher(atual.contato, novo.contato),
    formacao: preencher(atual.formacao, novo.formacao),
    saude: preencher(atual.saude, novo.saude),
    habilitacoes: {
      ...preencher(atual.habilitacoes, novo.habilitacoes),
      armamentos: juntarArmamentos(atual.habilitacoes.armamentos, novo.habilitacoes.armamentos),
    },
    contatosEmergencia: novo.contatosEmergencia.length ? novo.contatosEmergencia : atual.contatosEmergencia,
    cursosExternos: juntarCursos(atual.cursosExternos, novo.cursosExternos) as FichaComparavel['cursosExternos'],
    cursosInteresse: [
      ...novo.cursosInteresse,
      ...atual.cursosInteresse.filter((id) => !novo.cursosInteresse.includes(id)),
    ],
    observacoes,
  }
}

export function atualizacaoVazia(
  identificacao: Pick<PolicialDoc, 'nomeCompleto' | 'nomeGuerra' | 'patente'>,
  dados: AtualizacaoCadastroData
) {
  const { nomeCompleto, nomeGuerra, patente } = dados
  const resto = omitir(dados, ['matricula', 'nomeCompleto', 'nomeGuerra', 'patente', 'cursosSugeridos'])
  const temValor = (valor: unknown): boolean => {
    if (valor === undefined || valor === null || valor === '') return false
    if (valor instanceof Date) return true
    if (Array.isArray(valor)) return valor.length > 0
    if (typeof valor === 'object') return Object.values(valor).some(temValor)
    return true
  }
  return (
    nomeCompleto === identificacao.nomeCompleto &&
    nomeGuerra === identificacao.nomeGuerra &&
    patente === identificacao.patente &&
    !temValor(resto)
  )
}

const data = (valor?: Date | null) => (valor ? formatDate(valor) : '')
const contatoTexto = (contato: ContatoEmergencia) =>
  [contato.nome, contato.parentesco, contato.telefone].filter(Boolean).join(' · ')
const cursoTexto = (curso: CursoExterno) =>
  [
    curso.nome,
    curso.instituicao,
    data(curso.conclusao),
    curso.cargaHoraria ? `${curso.cargaHoraria} h` : '',
    curso.certificadoNumero ? `certificado ${curso.certificadoNumero}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

const CAMPOS: {
  campo: string
  rotulo: string
  texto: (ficha: FichaComparavel, curso: (id: string) => string) => string | null | undefined
}[] = [
  { campo: 'patente', rotulo: 'Patente', texto: (f) => f.patente },
  { campo: 'nomeCompleto', rotulo: 'Nome completo', texto: (f) => f.nomeCompleto },
  { campo: 'nomeGuerra', rotulo: 'Nome de guerra', texto: (f) => f.nomeGuerra },
  { campo: 'cpf', rotulo: 'CPF', texto: (f) => formatCpf(f.cpf ?? undefined) },
  { campo: 'dataNascimento', rotulo: 'Data de nascimento', texto: (f) => data(f.dataNascimento) },
  { campo: 'sexo', rotulo: 'Sexo', texto: (f) => f.sexo && optionLabel(SEXO_OPTIONS, f.sexo) },
  { campo: 'tipoSanguineo', rotulo: 'Tipo sanguíneo', texto: (f) => f.tipoSanguineo },
  { campo: 'situacao', rotulo: 'Situação', texto: (f) => f.situacao && optionLabel(SITUACAO_OPTIONS, f.situacao) },
  { campo: 'pelotao', rotulo: 'Pelotão / equipe', texto: (f) => f.pelotao },
  { campo: 'funcao', rotulo: 'Função', texto: (f) => f.funcao },
  { campo: 'dataInclusaoPmba', rotulo: 'Inclusão na PMBA', texto: (f) => data(f.dataInclusaoPmba) },
  { campo: 'dataApresentacaoCipe', rotulo: 'Apresentação na CIPE', texto: (f) => data(f.dataApresentacaoCipe) },
  {
    campo: 'nivelamentoCipe',
    rotulo: 'Nivelamento na CIPE',
    texto: (f) => (f.nivelamentoCipe ? formatMesAno(f.nivelamentoCipe) : ''),
  },
  { campo: 'contato', rotulo: 'Telefone', texto: (f) => f.contato.telefone },
  { campo: 'contato', rotulo: 'E-mail', texto: (f) => f.contato.email },
  { campo: 'contato', rotulo: 'Cidade', texto: (f) => f.contato.cidade },
  { campo: 'contato', rotulo: 'Bairro', texto: (f) => f.contato.bairro },
  {
    campo: 'contatosEmergencia',
    rotulo: 'Contatos de emergência',
    texto: (f) => f.contatosEmergencia.map(contatoTexto).join('\n'),
  },
  {
    campo: 'formacao',
    rotulo: 'Escolaridade',
    texto: (f) => f.formacao.escolaridade && optionLabel(ESCOLARIDADE_OPTIONS, f.formacao.escolaridade),
  },
  { campo: 'formacao', rotulo: 'Curso superior', texto: (f) => f.formacao.cursoSuperior },
  { campo: 'saude', rotulo: 'Operadora do plano', texto: (f) => f.saude.planoOperadora },
  { campo: 'saude', rotulo: 'Plano de saúde', texto: (f) => f.saude.planoNome },
  { campo: 'saude', rotulo: 'Carteira do plano', texto: (f) => f.saude.planoCarteira },
  { campo: 'saude', rotulo: 'Validade do plano', texto: (f) => data(f.saude.planoValidade) },
  { campo: 'saude', rotulo: 'Alergias', texto: (f) => f.saude.alergias },
  { campo: 'saude', rotulo: 'Restrições', texto: (f) => f.saude.restricoes },
  { campo: 'habilitacoes', rotulo: 'Categoria da CNH', texto: (f) => f.habilitacoes.cnhCategoria },
  { campo: 'habilitacoes', rotulo: 'Validade da CNH', texto: (f) => data(f.habilitacoes.cnhValidade) },
  { campo: 'habilitacoes', rotulo: 'Armamentos', texto: (f) => f.habilitacoes.armamentos.join('\n') },
  { campo: 'cursosExternos', rotulo: 'Cursos já realizados', texto: (f) => f.cursosExternos.map(cursoTexto).join('\n') },
  {
    campo: 'cursosInteresse',
    rotulo: 'Cursos de interesse',
    texto: (f, curso) => f.cursosInteresse.map((id, indice) => `${indice + 1}º ${curso(id)}`).join('\n'),
  },
  { campo: 'observacoes', rotulo: 'Observações', texto: (f) => f.observacoes },
]

export function compararFichas(
  antes: FichaComparavel,
  depois: FichaComparavel,
  nomeCurso: (id: string) => string = (id) => id
): AlteracaoCadastro[] {
  return CAMPOS.flatMap(({ campo, rotulo, texto }) => {
    const anterior = texto(antes, nomeCurso) || ''
    const novo = texto(depois, nomeCurso) || ''
    return anterior === novo ? [] : [{ campo, rotulo, antes: anterior, depois: novo }]
  })
}

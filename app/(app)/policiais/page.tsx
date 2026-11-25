import { listSugestoesAction } from '@/actions/policial-actions'
import { listCursosOpcoesAction } from '@/actions/curso-actions'
import { contarPreCadastrosAction } from '@/actions/pre-cadastro-actions'
import { PoliciaisListClient, type FiltrosIniciais } from '@/components/app/policiais/PoliciaisListClient'
import { SITUACAO_VALUES, type Situacao } from '@/lib/domain'
import type { TafStatus } from '@/lib/taf'

type SearchParams = { curso?: string; situacao?: string; taf?: string; reciclagem?: string }

const TAF_VALORES: TafStatus[] = ['em_dia', 'vencido', 'sem_registro']
const RECICLAGEM_VALORES = ['vencida', 'vencendo'] as const

export default async function PoliciaisPage({ searchParams }: { searchParams: SearchParams }) {
  const [{ pelotoes }, cursos, preCadastrosPendentes] = await Promise.all([
    listSugestoesAction(),
    listCursosOpcoesAction(),
    contarPreCadastrosAction(),
  ])
  const iniciais: FiltrosIniciais = {
    cursoId: cursos.some((curso) => curso.value === searchParams.curso) ? searchParams.curso! : '',
    situacao: (SITUACAO_VALUES as readonly string[]).includes(searchParams.situacao ?? '')
      ? (searchParams.situacao as Situacao)
      : '',
    taf: TAF_VALORES.includes(searchParams.taf as TafStatus) ? (searchParams.taf as TafStatus) : '',
    reciclagem: (RECICLAGEM_VALORES as readonly string[]).includes(searchParams.reciclagem ?? '')
      ? (searchParams.reciclagem as 'vencida' | 'vencendo')
      : '',
  }
  return (
    <PoliciaisListClient
      pelotoes={pelotoes}
      cursos={cursos}
      iniciais={iniciais}
      preCadastrosPendentes={preCadastrosPendentes}
    />
  )
}

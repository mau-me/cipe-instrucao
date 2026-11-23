import { listSugestoesAction } from '@/actions/policial-actions'
import { listCursosOpcoesAction } from '@/actions/curso-actions'
import { PoliciaisListClient } from '@/components/app/policiais/PoliciaisListClient'

export default async function PoliciaisPage({ searchParams }: { searchParams: { curso?: string } }) {
  const [{ pelotoes }, cursos] = await Promise.all([listSugestoesAction(), listCursosOpcoesAction()])
  const cursoInicial = cursos.some((curso) => curso.value === searchParams.curso) ? searchParams.curso! : ''
  return <PoliciaisListClient pelotoes={pelotoes} cursos={cursos} cursoInicial={cursoInicial} />
}

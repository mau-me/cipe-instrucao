import { notFound } from 'next/navigation'
import { getCursoInteresseAction } from '@/actions/curso-interesse-actions'
import { CursoInteresseDetalhe } from '@/components/app/cursos/CursoInteresseDetalhe'

export default async function CursoInteressePage({ params }: { params: { id: string } }) {
  const res = await getCursoInteresseAction(params.id)
  if ('error' in res) notFound()
  return <CursoInteresseDetalhe curso={res.curso} interessados={res.interessados} />
}

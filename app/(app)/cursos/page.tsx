import { CursosListClient } from '@/components/app/cursos/CursosListClient'
import { AREA_VALUES, type Area } from '@/lib/domain'

export default function CursosPage({ searchParams }: { searchParams: { area?: string } }) {
  const area = (AREA_VALUES as readonly string[]).includes(searchParams.area ?? '') ? (searchParams.area as Area) : ''
  return <CursosListClient areaInicial={area} />
}

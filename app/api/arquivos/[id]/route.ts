import { NextResponse } from 'next/server'
import { requireActiveUser } from '@/lib/auth'
import { getArquivo } from '@/lib/gridfs'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    await requireActiveUser()
  } catch {
    return new NextResponse('Não autorizado', { status: 401 })
  }

  const arquivo = await getArquivo(params.id)
  if (!arquivo) return new NextResponse('Arquivo não encontrado', { status: 404 })

  return new NextResponse(new Uint8Array(arquivo.buffer), {
    headers: {
      'Content-Type': arquivo.contentType,
      'Cache-Control': 'private, max-age=3600',
    },
  })
}

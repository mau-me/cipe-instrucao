import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtVerify } from 'jose'
import { isAdmin, type Role } from '@/lib/roles'

const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET não configurado')
}

const secretKey = new TextEncoder().encode(JWT_SECRET)
const SESSION_COOKIE = 'cipe_instrucao_session'
const ADMIN_PATHS = ['/usuarios', '/configuracoes']

interface JWTPayload {
  sub: string
  matricula: string
  nome: string
  role: Role
  purpose?: 'auth' | 'setup'
}

async function verifyTokenEdge(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey, { algorithms: ['HS256'] })
    return payload as unknown as JWTPayload
  } catch {
    return null
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const token = request.cookies.get(SESSION_COOKIE)?.value

  if (pathname.startsWith('/cadastro/')) {
    return NextResponse.next()
  }

  if (pathname === '/login') {
    if (token) {
      const session = await verifyTokenEdge(token)
      if (session && session.purpose !== 'setup') {
        return NextResponse.redirect(new URL('/', request.url))
      }
    }
    return NextResponse.next()
  }

  if (!token) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', pathname)
    return NextResponse.redirect(loginUrl)
  }

  const session = await verifyTokenEdge(token)

  if (!session || session.purpose === 'setup') {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (ADMIN_PATHS.some((path) => pathname.startsWith(path)) && !isAdmin(session.role)) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:jpg|jpeg|png|gif|svg|ico|webp|woff2?|ttf|eot)$).*)'],
}

export const ROLES = ['admin', 'user'] as const

export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  user: 'Usuário',
}

export function isAdmin(role: Role | string | null | undefined): boolean {
  return role === 'admin'
}

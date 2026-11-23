export function toPlain<T>(value: unknown): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function isDuplicateKey(error: unknown) {
  return typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000
}

export function firstIssue(error: { issues: { message: string }[] }, fallback = 'Dados inválidos') {
  return error.issues[0]?.message || fallback
}

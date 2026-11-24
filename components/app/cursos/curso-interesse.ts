import type { CursoInteresseOpcao } from '@/actions/curso-interesse-actions'

export function rotuloCursoInteresse(curso: Pick<CursoInteresseOpcao, 'nome' | 'sigla' | 'instituicao'>) {
  return `${curso.sigla ? `${curso.sigla} · ` : ''}${curso.nome} (${curso.instituicao})`
}

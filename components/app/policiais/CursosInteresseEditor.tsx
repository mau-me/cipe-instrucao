'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Lightbulb, Pencil, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { FieldSelect } from '@/components/app/FieldSelect'
import { CursoInteresseDialog } from '@/components/app/cursos/CursoInteresseDialog'
import { rotuloCursoInteresse } from '@/components/app/cursos/curso-interesse'
import { SugerirCursoDialog } from './SugerirCursoDialog'
import type { CursoInteresseOpcao } from '@/actions/curso-interesse-actions'
import { MAX_CURSOS_SUGERIDOS, SUGERIDO_PREFIXO, type CursoSugerido } from '@/lib/domain'

interface CursosInteresseEditorProps {
  value: string[]
  onChange: (value: string[]) => void
  opcoes: CursoInteresseOpcao[]
  error?: string
  permitirCadastro?: boolean
  sugeridos?: CursoSugerido[]
  onSugeridosChange?: (sugeridos: CursoSugerido[]) => void
  modoSugestao?: 'enviar' | 'validar'
}

export function CursosInteresseEditor({
  value,
  onChange,
  opcoes: opcoesIniciais,
  error,
  permitirCadastro = true,
  sugeridos = [],
  onSugeridosChange,
  modoSugestao,
}: CursosInteresseEditorProps) {
  const [opcoes, setOpcoes] = useState(opcoesIniciais)
  const [selecionado, setSelecionado] = useState('')
  const [novoAberto, setNovoAberto] = useState(false)
  const [sugestaoAberta, setSugestaoAberta] = useState(false)
  const [sugestaoEditada, setSugestaoEditada] = useState<CursoSugerido | undefined>()

  const porId = new Map(opcoes.map((opcao) => [opcao._id, opcao]))
  const sugeridoPorChave = new Map(sugeridos.map((curso) => [`${SUGERIDO_PREFIXO}${curso.id}`, curso]))
  const disponiveis = opcoes
    .filter((opcao) => opcao.ativo && !value.includes(opcao._id))
    .map((opcao) => ({ value: opcao._id, label: rotuloCursoInteresse(opcao) }))

  const adicionar = () => {
    if (!selecionado) return
    onChange([...value, selecionado])
    setSelecionado('')
  }

  const remover = (chave: string) => {
    onChange(value.filter((item) => item !== chave))
    const sugerido = sugeridoPorChave.get(chave)
    if (sugerido) onSugeridosChange?.(sugeridos.filter((curso) => curso.id !== sugerido.id))
  }

  const salvarSugestao = (curso: CursoSugerido) => {
    if (sugeridos.some((item) => item.id === curso.id)) {
      onSugeridosChange?.(sugeridos.map((item) => (item.id === curso.id ? curso : item)))
      return
    }
    onSugeridosChange?.([...sugeridos, curso])
    onChange([...value, `${SUGERIDO_PREFIXO}${curso.id}`])
  }

  const mover = (indice: number, destino: number) => {
    if (destino < 0 || destino >= value.length) return
    const proximo = [...value]
    const [item] = proximo.splice(indice, 1)
    proximo.splice(destino, 0, item)
    onChange(proximo)
  }

  return (
    <div className="space-y-4">
      {value.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum curso escolhido.</p>
      ) : (
        <ol className="space-y-2">
          {value.map((id, indice) => {
            const sugerido = sugeridoPorChave.get(id)
            if (sugerido) {
              return (
                <li key={id} className="flex items-center gap-2 rounded-lg border border-dashed border-brand/60 bg-card p-2 pl-3">
                  <span className="prefixo w-9 shrink-0 text-xl tabular-nums">{indice + 1}º</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-5">
                      {sugerido.sigla ? `${sugerido.sigla} · ${sugerido.nome}` : sugerido.nome}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {sugerido.instituicao}
                      <Badge variant="outline" className="ml-2 border-brand/60 text-brand">
                        {modoSugestao === 'validar' ? 'Novo · entra no catálogo ao aprovar' : 'Sugerido · aguarda validação'}
                      </Badge>
                    </p>
                  </div>
                  {modoSugestao === 'validar' && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar ${sugerido.nome}`}
                      onClick={() => {
                        setSugestaoEditada(sugerido)
                        setSugestaoAberta(true)
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Subir ${sugerido.nome}`}
                    disabled={indice === 0}
                    onClick={() => mover(indice, indice - 1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Descer ${sugerido.nome}`}
                    disabled={indice === value.length - 1}
                    onClick={() => mover(indice, indice + 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${sugerido.nome}`} onClick={() => remover(id)}>
                    <X className="h-4 w-4 text-destructive" />
                  </Button>
                </li>
              )
            }
            const curso = porId.get(id)
            return (
              <li key={id} className="flex items-center gap-2 rounded-lg border bg-card p-2 pl-3">
                <span className="prefixo w-9 shrink-0 text-xl tabular-nums">{indice + 1}º</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-5">
                    {curso ? (curso.sigla ? `${curso.sigla} · ${curso.nome}` : curso.nome) : 'Curso removido do catálogo'}
                  </p>
                  {curso && (
                    <p className="text-sm text-muted-foreground">
                      {curso.instituicao}
                      {!curso.ativo && (
                        <Badge variant="outline" className="ml-2">
                          Inativo
                        </Badge>
                      )}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Subir ${curso?.nome ?? 'curso'}`}
                  disabled={indice === 0}
                  onClick={() => mover(indice, indice - 1)}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Descer ${curso?.nome ?? 'curso'}`}
                  disabled={indice === value.length - 1}
                  onClick={() => mover(indice, indice + 1)}
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover ${curso?.nome ?? 'curso'}`}
                  onClick={() => remover(id)}
                >
                  <X className="h-4 w-4 text-destructive" />
                </Button>
              </li>
            )
          })}
        </ol>
      )}

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="min-w-0 flex-1">
          <FieldSelect
            id="curso-interesse-novo"
            value={selecionado}
            onValueChange={setSelecionado}
            options={disponiveis}
            emptyLabel={disponiveis.length ? 'Escolha um curso do catálogo' : 'Nenhum curso disponível'}
          />
        </div>
        <Button type="button" variant="outline" onClick={adicionar} disabled={!selecionado}>
          <Plus className="h-4 w-4" />
          Adicionar
        </Button>
      </div>
      {modoSugestao === 'enviar' && (
        <div className="space-y-1">
          <Button
            type="button"
            variant="ghost"
            disabled={sugeridos.length >= MAX_CURSOS_SUGERIDOS}
            onClick={() => {
              setSugestaoEditada(undefined)
              setSugestaoAberta(true)
            }}
          >
            <Lightbulb className="h-4 w-4" />
            Meu curso não está na lista
          </Button>
          {sugeridos.length >= MAX_CURSOS_SUGERIDOS && (
            <p className="text-sm text-muted-foreground">Você pode sugerir até {MAX_CURSOS_SUGERIDOS} cursos.</p>
          )}
        </div>
      )}

      {modoSugestao && (
        <SugerirCursoDialog
          open={sugestaoAberta}
          onOpenChange={setSugestaoAberta}
          curso={sugestaoEditada}
          onSalvo={salvarSugestao}
        />
      )}

      {permitirCadastro && (
        <>
          <Button type="button" variant="ghost" onClick={() => setNovoAberto(true)}>
            <Plus className="h-4 w-4" />
            Cadastrar curso no catálogo
          </Button>

          <CursoInteresseDialog
            open={novoAberto}
            onOpenChange={setNovoAberto}
            onSalvo={(curso) => {
              setOpcoes((atuais) => [...atuais, curso])
              onChange([...value, curso._id])
            }}
          />
        </>
      )}
    </div>
  )
}

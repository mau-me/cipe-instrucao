'use client'

import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldSelect } from '@/components/app/FieldSelect'

export type PolicialSelecionavel = {
  _id: string
  matricula: string
  nomeGuerra: string
  patente: string
  pelotao?: string
  detalhe?: string
}

interface SeletorPoliciaisProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  titulo: string
  descricao: string
  policiais: PolicialSelecionavel[]
  bloqueados: Set<string>
  rotuloBloqueado: string
  onConfirmar: (ids: string[]) => void
}

function normalizar(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function SeletorPoliciais(props: SeletorPoliciaisProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-lg">
        {props.open && <Conteudo {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function Conteudo({
  onOpenChange,
  titulo,
  descricao,
  policiais,
  bloqueados,
  rotuloBloqueado,
  onConfirmar,
}: SeletorPoliciaisProps) {
  const [busca, setBusca] = useState('')
  const [pelotao, setPelotao] = useState('')
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())

  const pelotoes = useMemo(
    () =>
      Array.from(new Set(policiais.map((policial) => policial.pelotao).filter((item): item is string => !!item)))
        .sort((a, b) => a.localeCompare(b, 'pt-BR'))
        .map((item) => ({ value: item, label: item })),
    [policiais]
  )

  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim())
    return policiais.filter((policial) => {
      if (pelotao && policial.pelotao !== pelotao) return false
      if (!termo) return true
      return normalizar(`${policial.nomeGuerra} ${policial.matricula} ${policial.patente}`).includes(termo)
    })
  }, [policiais, busca, pelotao])

  const disponiveis = visiveis.filter((policial) => !bloqueados.has(policial._id))
  const todosMarcados = disponiveis.length > 0 && disponiveis.every((policial) => selecionados.has(policial._id))

  const alternar = (ids: string[], marcado: boolean) =>
    setSelecionados((atual) => {
      const novo = new Set(atual)
      for (const id of ids) {
        if (marcado) novo.add(id)
        else novo.delete(id)
      }
      return novo
    })

  return (
    <>
      <DialogHeader>
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>{descricao}</DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Nome de guerra ou matrícula"
            className="pl-9"
            aria-label="Buscar policial"
          />
        </div>
        {pelotoes.length > 0 && (
          <FieldSelect value={pelotao} onValueChange={setPelotao} options={pelotoes} emptyLabel="Todos os pelotões" />
        )}
        <div className="flex min-h-11 items-center gap-3">
          <Checkbox
            id="seletor-marcar-todos"
            checked={todosMarcados}
            disabled={disponiveis.length === 0}
            onCheckedChange={(checked) => alternar(disponiveis.map((policial) => policial._id), !!checked)}
          />
          <Label htmlFor="seletor-marcar-todos">Marcar todos da lista ({disponiveis.length})</Label>
        </div>
      </div>
      <ul className="-mx-4 min-h-0 flex-1 overflow-y-auto border-t px-4">
        {visiveis.length === 0 ? (
          <li className="py-6 text-center text-sm text-muted-foreground">Nenhum policial encontrado.</li>
        ) : (
          visiveis.map((policial) => {
            const bloqueado = bloqueados.has(policial._id)
            const id = `seletor-${policial._id}`
            return (
              <li key={policial._id} className="flex min-h-12 items-center gap-3 border-b py-1 last:border-b-0">
                <Checkbox
                  id={id}
                  checked={bloqueado || selecionados.has(policial._id)}
                  disabled={bloqueado}
                  onCheckedChange={(checked) => alternar([policial._id], !!checked)}
                />
                <Label htmlFor={id} className="flex min-w-0 flex-1 flex-col items-start gap-0 py-2 font-normal">
                  <span className="truncate">
                    <span className="mr-1 text-sm font-semibold text-muted-foreground">{policial.patente}</span>
                    <span className="prefixo text-lg">{policial.nomeGuerra}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {[policial.matricula, policial.pelotao, policial.detalhe, bloqueado ? rotuloBloqueado : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </Label>
              </li>
            )
          })
        )}
      </ul>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button
          disabled={selecionados.size === 0}
          onClick={() => {
            onConfirmar(Array.from(selecionados))
            onOpenChange(false)
          }}
        >
          {selecionados.size === 0
            ? 'Adicionar'
            : `Adicionar ${selecionados.size} ${selecionados.size === 1 ? 'policial' : 'policiais'}`}
        </Button>
      </DialogFooter>
    </>
  )
}

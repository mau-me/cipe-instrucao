'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Search, UserPlus } from 'lucide-react'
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
import { addParticipantesAction, type PolicialOpcao } from '@/actions/turma-actions'
import { SITUACAO_OPTIONS } from '@/lib/domain'
import { optionLabel } from '@/lib/format'

interface AdicionarParticipantesProps {
  turmaId: string
  policiais: PolicialOpcao[]
  inscritos: string[]
}

function normalizar(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function AdicionarParticipantes({ turmaId, policiais, inscritos }: AdicionarParticipantesProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busca, setBusca] = useState('')
  const [pelotao, setPelotao] = useState('')
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())
  const [pending, startTransition] = useTransition()

  const jaInscritos = useMemo(() => new Set(inscritos), [inscritos])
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

  const disponiveisVisiveis = visiveis.filter((policial) => !jaInscritos.has(policial._id))
  const todosVisiveisMarcados =
    disponiveisVisiveis.length > 0 && disponiveisVisiveis.every((policial) => selecionados.has(policial._id))

  const alternar = (id: string, marcado: boolean) =>
    setSelecionados((atual) => {
      const novo = new Set(atual)
      if (marcado) novo.add(id)
      else novo.delete(id)
      return novo
    })

  const alternarVisiveis = (marcado: boolean) =>
    setSelecionados((atual) => {
      const novo = new Set(atual)
      for (const policial of disponiveisVisiveis) {
        if (marcado) novo.add(policial._id)
        else novo.delete(policial._id)
      }
      return novo
    })

  const fechar = (aberto: boolean) => {
    setOpen(aberto)
    if (!aberto) {
      setBusca('')
      setPelotao('')
      setSelecionados(new Set())
    }
  }

  const handleAdicionar = () =>
    startTransition(async () => {
      const res = await addParticipantesAction(turmaId, Array.from(selecionados))
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(
        res.adicionados === 1 ? '1 participante adicionado' : `${res.adicionados} participantes adicionados`
      )
      fechar(false)
      router.refresh()
    })

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" />
        Adicionar participantes
      </Button>
      <Dialog open={open} onOpenChange={fechar}>
        <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Adicionar participantes</DialogTitle>
            <DialogDescription>Marque os policiais e confirme. Quem já está na turma aparece desmarcado.</DialogDescription>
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
                id="marcar-visiveis"
                checked={todosVisiveisMarcados}
                disabled={disponiveisVisiveis.length === 0}
                onCheckedChange={(checked) => alternarVisiveis(!!checked)}
              />
              <Label htmlFor="marcar-visiveis">
                Marcar todos da lista ({disponiveisVisiveis.length})
              </Label>
            </div>
          </div>
          <ul className="-mx-4 min-h-0 flex-1 overflow-y-auto border-t px-4">
            {visiveis.length === 0 ? (
              <li className="py-6 text-center text-sm text-muted-foreground">Nenhum policial encontrado.</li>
            ) : (
              visiveis.map((policial) => {
                const inscrito = jaInscritos.has(policial._id)
                const id = `participante-${policial._id}`
                return (
                  <li key={policial._id} className="flex min-h-12 items-center gap-3 border-b py-1 last:border-b-0">
                    <Checkbox
                      id={id}
                      checked={inscrito || selecionados.has(policial._id)}
                      disabled={inscrito}
                      onCheckedChange={(checked) => alternar(policial._id, !!checked)}
                    />
                    <Label htmlFor={id} className="flex min-w-0 flex-1 flex-col items-start gap-0 py-2 font-normal">
                      <span className="truncate">
                        <span className="mr-1 text-sm font-semibold text-muted-foreground">{policial.patente}</span>
                        <span className="prefixo text-lg">{policial.nomeGuerra}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {policial.matricula}
                        {policial.pelotao ? ` · ${policial.pelotao}` : ''}
                        {policial.situacao !== 'ativo' ? ` · ${optionLabel(SITUACAO_OPTIONS, policial.situacao)}` : ''}
                        {inscrito ? ' · já na turma' : ''}
                      </span>
                    </Label>
                  </li>
                )
              })
            )}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => fechar(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button onClick={handleAdicionar} disabled={pending || selecionados.size === 0}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {selecionados.size === 0
                ? 'Adicionar'
                : `Adicionar ${selecionados.size} ${selecionados.size === 1 ? 'policial' : 'policiais'}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

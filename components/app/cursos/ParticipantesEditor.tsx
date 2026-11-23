'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Save, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { FieldSelect } from '@/components/app/FieldSelect'
import { FotoPolicial } from '@/components/app/policiais/FotoPolicial'
import { AdicionarParticipantes } from './AdicionarParticipantes'
import { ValidadeBadge } from './CursoBadges'
import {
  removeParticipacaoAction,
  updateParticipacoesAction,
  type ParticipanteItem,
  type PolicialOpcao,
} from '@/actions/turma-actions'
import { participacaoLinhaSchema } from '@/lib/validation'
import { STATUS_PARTICIPACAO_OPTIONS, type StatusParticipacao } from '@/lib/domain'
import { formatDate, toDateInput } from '@/lib/format'

type Linha = {
  status: StatusParticipacao
  frequencia: string
  nota: string
  dataConclusao: string
  certificadoNumero: string
}

function linhaDe(participante: ParticipanteItem): Linha {
  return {
    status: participante.status,
    frequencia: participante.frequencia === undefined ? '' : String(participante.frequencia),
    nota: participante.nota === undefined ? '' : String(participante.nota),
    dataConclusao: toDateInput(participante.dataConclusao),
    certificadoNumero: participante.certificadoNumero ?? '',
  }
}

function iguais(a: Linha, b: Linha) {
  return (
    a.status === b.status &&
    a.frequencia === b.frequencia &&
    a.nota === b.nota &&
    a.dataConclusao === b.dataConclusao &&
    a.certificadoNumero === b.certificadoNumero
  )
}

function numero(value: string) {
  const limpo = value.trim().replace(',', '.')
  return limpo === '' ? '' : Number(limpo)
}

interface ParticipantesEditorProps {
  turmaId: string
  aceitaParticipantes: boolean
  vagas?: number
  participantes: ParticipanteItem[]
  policiais: PolicialOpcao[]
}

export function ParticipantesEditor({
  turmaId,
  aceitaParticipantes,
  vagas,
  participantes,
  policiais,
}: ParticipantesEditorProps) {
  const router = useRouter()
  const originais = useMemo(
    () => new Map(participantes.map((participante) => [participante._id, linhaDe(participante)])),
    [participantes]
  )
  const [linhas, setLinhas] = useState<Record<string, Linha>>(() => Object.fromEntries(originais))
  const [erros, setErros] = useState<Record<string, string>>({})
  const [remover, setRemover] = useState<ParticipanteItem | null>(null)
  const [statusLote, setStatusLote] = useState('')
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    setLinhas((atual) => {
      const proximo: Record<string, Linha> = {}
      originais.forEach((original, id) => {
        const editada = atual[id]
        proximo[id] = editada && !iguais(editada, original) ? editada : original
      })
      return proximo
    })
  }, [originais])

  const alteradas = participantes.filter((participante) => {
    const linha = linhas[participante._id]
    const original = originais.get(participante._id)
    return linha && original && !iguais(linha, original)
  })

  const setCampo = (id: string, campo: keyof Linha, valor: string) =>
    setLinhas((atual) => ({ ...atual, [id]: { ...atual[id], [campo]: valor } }))

  const aplicarStatusLote = (status: string) => {
    setStatusLote('')
    if (!status) return
    setLinhas((atual) =>
      Object.fromEntries(
        Object.entries(atual).map(([id, linha]) => [id, { ...linha, status: status as StatusParticipacao }])
      )
    )
  }

  const handleSalvar = () => {
    const payload = alteradas.map((participante) => {
      const linha = linhas[participante._id]
      return {
        id: participante._id,
        status: linha.status,
        frequencia: numero(linha.frequencia),
        nota: numero(linha.nota),
        dataConclusao: linha.status === 'concluido' ? linha.dataConclusao : '',
        certificadoNumero: linha.certificadoNumero,
        observacoes: participante.observacoes ?? '',
      }
    })
    const novosErros: Record<string, string> = {}
    for (const item of payload) {
      const parsed = participacaoLinhaSchema.safeParse(item)
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        const campo = issue?.path[0] === 'frequencia' ? 'Frequência' : issue?.path[0] === 'nota' ? 'Nota' : 'Campo'
        novosErros[item.id] = `${campo}: ${issue?.message ?? 'valor inválido'}`
      }
    }
    setErros(novosErros)
    if (Object.keys(novosErros).length) {
      toast.error('Revise as linhas destacadas')
      return
    }
    startTransition(async () => {
      const res = await updateParticipacoesAction(turmaId, payload)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(res.atualizados === 1 ? '1 lançamento salvo' : `${res.atualizados} lançamentos salvos`)
      router.refresh()
    })
  }

  const handleRemover = () => {
    if (!remover) return
    const alvo = remover
    startTransition(async () => {
      const res = await removeParticipacaoAction(alvo._id)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(`${alvo.nomeGuerra} removido da turma`)
      setRemover(null)
      router.refresh()
    })
  }

  const excedeVagas = vagas !== undefined && participantes.length > vagas

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <CardTitle>Participantes</CardTitle>
          <p className={`text-sm ${excedeVagas ? 'font-medium text-warning' : 'text-muted-foreground'}`}>
            {participantes.length} {participantes.length === 1 ? 'participante' : 'participantes'}
            {vagas ? ` de ${vagas} vagas` : ''}
            {excedeVagas ? ' · acima do número de vagas' : ''}
          </p>
        </div>
        {aceitaParticipantes && (
          <AdicionarParticipantes
            turmaId={turmaId}
            policiais={policiais}
            inscritos={participantes.map((participante) => participante.policialId)}
          />
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {participantes.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <Users className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {aceitaParticipantes
                ? 'Nenhum participante ainda. Adicione os policiais que vão fazer a turma.'
                : 'Esta turma não tem participantes.'}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-full space-y-1.5 sm:w-64">
                <Label htmlFor="status-lote">Marcar todos como</Label>
                <FieldSelect
                  id="status-lote"
                  value={statusLote}
                  onValueChange={aplicarStatusLote}
                  options={STATUS_PARTICIPACAO_OPTIONS}
                  emptyLabel="Escolha um status"
                />
              </div>
              <p className="pb-2 text-xs text-muted-foreground">Nada é gravado até você salvar o lançamento.</p>
            </div>

            <ul className="divide-y rounded-xl border">
              {participantes.map((participante) => {
                const linha = linhas[participante._id] ?? linhaDe(participante)
                const original = originais.get(participante._id)
                const alterada = original ? !iguais(linha, original) : false
                const prefixo = `p-${participante._id}`
                return (
                  <li
                    key={participante._id}
                    className={`space-y-3 p-3 ${alterada ? 'bg-secondary/60' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <FotoPolicial fotoId={participante.fotoId} nome={participante.nomeGuerra} className="size-11 text-sm" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/policiais/${participante.policialId}`} className="truncate hover:underline">
                          <span className="mr-1 text-sm font-semibold text-muted-foreground">{participante.patente}</span>
                          <span className="prefixo text-lg">{participante.nomeGuerra}</span>
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {participante.matricula}
                          {participante.arquivado ? ' · ficha arquivada' : ''}
                          {participante.status === 'concluido' && participante.validoAte
                            ? ` · válido até ${formatDate(participante.validoAte)}`
                            : ''}
                        </p>
                      </div>
                      {participante.status === 'concluido' && <ValidadeBadge validoAte={participante.validoAte} />}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label={`Remover ${participante.nomeGuerra} da turma`}
                        onClick={() => setRemover(participante)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(10rem,1.4fr)_6rem_6rem_minmax(9rem,1fr)_minmax(9rem,1fr)]">
                      <div className="col-span-2 space-y-1 md:col-span-1">
                        <Label htmlFor={`${prefixo}-status`} className="text-xs">Status</Label>
                        <FieldSelect
                          id={`${prefixo}-status`}
                          value={linha.status}
                          onValueChange={(value) => setCampo(participante._id, 'status', value)}
                          options={STATUS_PARTICIPACAO_OPTIONS}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`${prefixo}-frequencia`} className="text-xs">Frequência %</Label>
                        <Input
                          id={`${prefixo}-frequencia`}
                          inputMode="decimal"
                          value={linha.frequencia}
                          onChange={(event) => setCampo(participante._id, 'frequencia', event.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`${prefixo}-nota`} className="text-xs">Nota</Label>
                        <Input
                          id={`${prefixo}-nota`}
                          inputMode="decimal"
                          value={linha.nota}
                          onChange={(event) => setCampo(participante._id, 'nota', event.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`${prefixo}-conclusao`} className="text-xs">Conclusão</Label>
                        <Input
                          id={`${prefixo}-conclusao`}
                          type="date"
                          value={linha.status === 'concluido' ? linha.dataConclusao : ''}
                          disabled={linha.status !== 'concluido'}
                          onChange={(event) => setCampo(participante._id, 'dataConclusao', event.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`${prefixo}-certificado`} className="text-xs">Nº do certificado</Label>
                        <Input
                          id={`${prefixo}-certificado`}
                          value={linha.certificadoNumero}
                          onChange={(event) => setCampo(participante._id, 'certificadoNumero', event.target.value)}
                          autoComplete="off"
                        />
                      </div>
                    </div>
                    {erros[participante._id] && (
                      <p className="text-sm text-destructive" role="alert">
                        {erros[participante._id]}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="text-xs text-muted-foreground">
              Sem data de conclusão, vale o término da turma. A validade é calculada pela reciclagem do curso.
            </p>
          </>
        )}

        {alteradas.length > 0 && (
          <div className="sticky bottom-20 z-10 flex gap-2 lg:bottom-4">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="flex-1 bg-card"
              disabled={pending}
              onClick={() => {
                setLinhas(Object.fromEntries(originais))
                setErros({})
              }}
            >
              Descartar
            </Button>
            <Button type="button" size="lg" className="flex-[2]" onClick={handleSalvar} disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar lançamento ({alteradas.length})
            </Button>
          </div>
        )}
      </CardContent>

      <AlertDialog open={!!remover} onOpenChange={(open) => !open && setRemover(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {remover?.nomeGuerra} da turma?</AlertDialogTitle>
            <AlertDialogDescription>
              A participação, com status, nota e certificado, é apagada e some da ficha do policial.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemover}
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

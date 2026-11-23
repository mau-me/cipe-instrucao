'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ClipboardCheck, Loader2, Save, Trash2, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldSelect } from '@/components/app/FieldSelect'
import { FormField, FormSection } from '@/components/app/FormField'
import { PageHeader } from '@/components/app/PageHeader'
import { TafBadge } from '@/components/app/policiais/StatusBadges'
import { SeletorPoliciais } from '@/components/app/policiais/SeletorPoliciais'
import { createAvaliacoesEmLoteAction } from '@/actions/avaliacao-actions'
import type { PolicialListItem } from '@/actions/policial-actions'
import { avaliacaoLoteSchema } from '@/lib/validation'
import { RESULTADO_TAF_OPTIONS, TIPO_AVALIACAO_OPTIONS, type TafIndice } from '@/lib/domain'
import { TAF_STATUS_LABELS } from '@/lib/taf'
import { toDateInput } from '@/lib/format'
import { numeroOuVazio } from './indices'

type Linha = { policialId: string; resultado: string; valores: Record<string, string> }

interface AplicacaoTafClientProps {
  policiais: PolicialListItem[]
  indices: TafIndice[]
}

export function AplicacaoTafClient({ policiais, indices }: AplicacaoTafClientProps) {
  const router = useRouter()
  const [data, setData] = useState(() => toDateInput(new Date()))
  const [tipo, setTipo] = useState('taf')
  const [avaliador, setAvaliador] = useState('')
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroData, setErroData] = useState<string>()
  const [seletor, setSeletor] = useState(false)
  const [resultadoLote, setResultadoLote] = useState('')
  const [pending, startTransition] = useTransition()

  const ativos = useMemo(() => indices.filter((indice) => indice.ativo).sort((a, b) => a.ordem - b.ordem), [indices])
  const porId = useMemo(() => new Map(policiais.map((policial) => [policial._id, policial])), [policiais])
  const naLista = useMemo(() => new Set(linhas.map((linha) => linha.policialId)), [linhas])
  const pendentesTaf = policiais.filter(
    (policial) => policial.situacao === 'ativo' && policial.taf !== 'em_dia' && !naLista.has(policial._id)
  )

  const opcoes = useMemo(
    () => policiais.map((policial) => ({ ...policial, detalhe: TAF_STATUS_LABELS[policial.taf] })),
    [policiais]
  )

  const adicionar = (ids: string[]) =>
    setLinhas((atual) => {
      const existentes = new Set(atual.map((linha) => linha.policialId))
      const novas = ids
        .filter((id) => !existentes.has(id))
        .map((policialId) => ({ policialId, resultado: '', valores: {} }))
      return [...atual, ...novas].sort((a, b) =>
        (porId.get(a.policialId)?.nomeGuerra ?? '').localeCompare(porId.get(b.policialId)?.nomeGuerra ?? '', 'pt-BR')
      )
    })

  const atualizar = (policialId: string, mudanca: Partial<Linha>) =>
    setLinhas((atual) => atual.map((linha) => (linha.policialId === policialId ? { ...linha, ...mudanca } : linha)))

  const aplicarResultado = (resultado: string) => {
    setResultadoLote('')
    if (resultado) setLinhas((atual) => atual.map((linha) => ({ ...linha, resultado })))
  }

  const handleSalvar = () => {
    const novosErros: Record<string, string> = {}
    const payloadLinhas = linhas.map((linha) => {
      const indicesLinha = Object.fromEntries(
        ativos.map((indice) => [indice.chave, numeroOuVazio(linha.valores[indice.chave] ?? '')])
      )
      if (!linha.resultado) novosErros[linha.policialId] = 'Informe o resultado'
      else if (Object.values(indicesLinha).some((valor) => typeof valor === 'number' && (Number.isNaN(valor) || valor < 0)))
        novosErros[linha.policialId] = 'Digite só números positivos nos índices'
      return { policialId: linha.policialId, resultado: linha.resultado, indices: indicesLinha }
    })
    const payload = { data, tipo, avaliador, linhas: payloadLinhas }
    const parsed = avaliacaoLoteSchema.safeParse(payload)
    const issueData = parsed.success ? undefined : parsed.error.issues.find((issue) => issue.path[0] === 'data')
    setErroData(issueData?.message)
    setErros(novosErros)
    if (Object.keys(novosErros).length || issueData) {
      toast.error('Revise os campos destacados')
      return
    }
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Dados inválidos')
      return
    }
    startTransition(async () => {
      const res = await createAvaliacoesEmLoteAction(payload)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success(res.total === 1 ? '1 avaliação lançada' : `${res.total} avaliações lançadas`)
      setLinhas([])
      setErros({})
      router.refresh()
    })
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 py-2">
      <PageHeader title="Aplicação do TAF" description="Lance o resultado de vários policiais de uma vez" />

      <FormSection title="Dados da aplicação">
        <FormField label="Data" htmlFor="lote-data" error={erroData}>
          <Input id="lote-data" type="date" value={data} onChange={(event) => setData(event.target.value)} />
        </FormField>
        <FormField label="Tipo" htmlFor="lote-tipo">
          <FieldSelect id="lote-tipo" value={tipo} onValueChange={setTipo} options={TIPO_AVALIACAO_OPTIONS} />
        </FormField>
        <FormField label="Avaliador" htmlFor="lote-avaliador" hint="Opcional" className="sm:col-span-2">
          <Input id="lote-avaliador" value={avaliador} onChange={(event) => setAvaliador(event.target.value)} />
        </FormField>
      </FormSection>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>Policiais avaliados</CardTitle>
            <CardDescription>
              {linhas.length === 0
                ? 'Adicione quem fez a avaliação.'
                : `${linhas.length} ${linhas.length === 1 ? 'policial' : 'policiais'} na lista`}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendentesTaf.length > 0 && (
              <Button variant="outline" onClick={() => adicionar(pendentesTaf.map((policial) => policial._id))}>
                Adicionar quem está sem TAF em dia ({pendentesTaf.length})
              </Button>
            )}
            <Button onClick={() => setSeletor(true)}>
              <UserPlus className="h-4 w-4" />
              Adicionar policiais
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {linhas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <ClipboardCheck className="h-8 w-8 text-muted-foreground" />
              <p className="max-w-sm text-sm text-muted-foreground">
                Cada policial vira uma linha com o resultado e {ativos.length ? 'um campo por índice ativo' : 'o resultado'}.
                {ativos.length === 0 && ' Não há índices ativos na configuração do TAF.'}
              </p>
            </div>
          ) : (
            <>
              <div className="w-full space-y-1.5 sm:w-64">
                <Label htmlFor="resultado-lote">Marcar todos como</Label>
                <FieldSelect
                  id="resultado-lote"
                  value={resultadoLote}
                  onValueChange={aplicarResultado}
                  options={RESULTADO_TAF_OPTIONS}
                  emptyLabel="Escolha um resultado"
                />
              </div>
              <ul className="divide-y rounded-xl border">
                {linhas.map((linha) => {
                  const policial = porId.get(linha.policialId)
                  if (!policial) return null
                  const prefixo = `lote-${linha.policialId}`
                  return (
                    <li key={linha.policialId} className="space-y-3 p-3">
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <Link href={`/policiais/${policial._id}`} className="truncate hover:underline">
                            <span className="mr-1 text-sm font-semibold text-muted-foreground">{policial.patente}</span>
                            <span className="prefixo text-lg">{policial.nomeGuerra}</span>
                          </Link>
                          <p className="text-xs text-muted-foreground">{policial.matricula}</p>
                        </div>
                        <TafBadge status={policial.taf} />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11"
                          aria-label={`Tirar ${policial.nomeGuerra} da lista`}
                          onClick={() => setLinhas((atual) => atual.filter((item) => item.policialId !== linha.policialId))}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                        <div className="col-span-2 space-y-1 sm:col-span-1 md:col-span-1">
                          <Label htmlFor={`${prefixo}-resultado`} className="text-xs">Resultado</Label>
                          <FieldSelect
                            id={`${prefixo}-resultado`}
                            value={linha.resultado}
                            onValueChange={(value) => atualizar(linha.policialId, { resultado: value })}
                            options={RESULTADO_TAF_OPTIONS}
                            emptyLabel="Selecione"
                          />
                        </div>
                        {ativos.map((indice) => (
                          <div key={indice.chave} className="space-y-1">
                            <Label htmlFor={`${prefixo}-${indice.chave}`} className="text-xs">
                              {indice.rotulo} ({indice.unidade})
                            </Label>
                            <Input
                              id={`${prefixo}-${indice.chave}`}
                              inputMode="decimal"
                              value={linha.valores[indice.chave] ?? ''}
                              onChange={(event) =>
                                atualizar(linha.policialId, {
                                  valores: { ...linha.valores, [indice.chave]: event.target.value },
                                })
                              }
                            />
                          </div>
                        ))}
                      </div>
                      {erros[linha.policialId] && (
                        <p className="text-sm text-destructive" role="alert">
                          {erros[linha.policialId]}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {linhas.length > 0 && (
        <div className="sticky bottom-20 z-10 flex gap-2 lg:bottom-4">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="flex-1 bg-card"
            disabled={pending}
            onClick={() => {
              setLinhas([])
              setErros({})
            }}
          >
            Limpar lista
          </Button>
          <Button type="button" size="lg" className="flex-[2]" onClick={handleSalvar} disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Lançar {linhas.length} {linhas.length === 1 ? 'avaliação' : 'avaliações'}
          </Button>
        </div>
      )}

      <SeletorPoliciais
        open={seletor}
        onOpenChange={setSeletor}
        titulo="Adicionar policiais"
        descricao="Marque quem fez a avaliação. Quem já está na lista aparece bloqueado."
        policiais={opcoes}
        bloqueados={naLista}
        rotuloBloqueado="já na lista"
        onConfirmar={adicionar}
      />
    </div>
  )
}

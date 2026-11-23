'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Loader2, Plus, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField, issuesToErrors } from '@/components/app/FormField'
import { updateTafConfigAction, type TafConfigPlain } from '@/actions/config-actions'
import { tafConfigSchema } from '@/lib/validation'
import { formatDate } from '@/lib/format'

type IndiceForm = { key: string; chave?: string; rotulo: string; unidade: string; ativo: boolean }

function novaChave() {
  return Math.random().toString(36).slice(2, 10)
}

export function TafConfigForm({ config }: { config: TafConfigPlain }) {
  const router = useRouter()
  const [validade, setValidade] = useState(String(config.validadeMeses))
  const [indices, setIndices] = useState<IndiceForm[]>(() =>
    config.indices.map((indice) => ({ key: indice.chave, ...indice }))
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, startTransition] = useTransition()

  const atualizar = (key: string, mudanca: Partial<IndiceForm>) =>
    setIndices((atual) => atual.map((item) => (item.key === key ? { ...item, ...mudanca } : item)))

  const mover = (posicao: number, direcao: -1 | 1) =>
    setIndices((atual) => {
      const destino = posicao + direcao
      if (destino < 0 || destino >= atual.length) return atual
      const copia = [...atual]
      ;[copia[posicao], copia[destino]] = [copia[destino], copia[posicao]]
      return copia
    })

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const payload = {
      validadeMeses: validade.trim() === '' ? NaN : Number(validade),
      indices: indices.map(({ chave, rotulo, unidade, ativo }) => ({ chave, rotulo, unidade, ativo })),
    }
    const parsed = tafConfigSchema.safeParse(payload)
    if (!parsed.success) {
      const erros = issuesToErrors(parsed.error.issues)
      if (erros.validadeMeses && Number.isNaN(payload.validadeMeses)) erros.validadeMeses = 'Informe a validade em meses'
      setErrors(erros)
      toast.error('Revise os campos destacados')
      return
    }
    setErrors({})
    startTransition(async () => {
      const res = await updateTafConfigAction(payload)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      toast.success('Configuração do TAF salva')
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Validade</CardTitle>
          <CardDescription>
            Por quantos meses a última avaliação mantém o TAF em dia. Mudar aqui recalcula os alertas na hora.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormField label="Validade (meses)" htmlFor="validade" error={errors.validadeMeses} className="max-w-48">
            <Input
              id="validade"
              type="number"
              inputMode="numeric"
              min={1}
              max={60}
              value={validade}
              onChange={(event) => setValidade(event.target.value)}
            />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Índices avaliados</CardTitle>
          <CardDescription>
            Aparecem como colunas no lançamento, nesta ordem. Desativar um índice tira ele dos formulários novos, mas
            mantém os valores já lançados no histórico.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {errors.indices && (
            <p className="text-sm text-destructive" role="alert">
              {errors.indices}
            </p>
          )}
          {indices.length === 0 && <p className="text-sm text-muted-foreground">Nenhum índice configurado.</p>}
          <ul className="space-y-3">
            {indices.map((indice, posicao) => (
              <li
                key={indice.key}
                className={`space-y-3 rounded-xl border p-3 ${indice.ativo ? '' : 'bg-muted/60'}`}
              >
                <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                  <FormField
                    label="Nome"
                    htmlFor={`indice-${indice.key}-rotulo`}
                    error={errors[`indices.${posicao}.rotulo`]}
                  >
                    <Input
                      id={`indice-${indice.key}-rotulo`}
                      value={indice.rotulo}
                      onChange={(event) => atualizar(indice.key, { rotulo: event.target.value })}
                    />
                  </FormField>
                  <FormField
                    label="Unidade"
                    htmlFor={`indice-${indice.key}-unidade`}
                    error={errors[`indices.${posicao}.unidade`]}
                  >
                    <Input
                      id={`indice-${indice.key}-unidade`}
                      value={indice.unidade}
                      placeholder="m, rep, s"
                      onChange={(event) => atualizar(indice.key, { unidade: event.target.value })}
                    />
                  </FormField>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      id={`indice-${indice.key}-ativo`}
                      checked={indice.ativo}
                      onCheckedChange={(checked) => atualizar(indice.key, { ativo: checked })}
                    />
                    <Label htmlFor={`indice-${indice.key}-ativo`}>{indice.ativo ? 'Ativo' : 'Desativado'}</Label>
                    {!indice.chave && <span className="text-xs text-muted-foreground">· novo</span>}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      disabled={posicao === 0}
                      aria-label={`Subir ${indice.rotulo || 'índice'}`}
                      onClick={() => mover(posicao, -1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      disabled={posicao === indices.length - 1}
                      aria-label={`Descer ${indice.rotulo || 'índice'}`}
                      onClick={() => mover(posicao, 1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    {!indice.chave && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setIndices((atual) => atual.filter((item) => item.key !== indice.key))}
                      >
                        Descartar
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIndices((atual) => [...atual, { key: novaChave(), rotulo: '', unidade: '', ativo: true }])}
          >
            <Plus className="h-4 w-4" />
            Adicionar índice
          </Button>
        </CardContent>
      </Card>

      {config.updatedAt && (
        <p className="text-xs text-muted-foreground">
          Última alteração em {formatDate(config.updatedAt)} por {config.updatedBy}.
        </p>
      )}

      <div className="sticky bottom-20 z-10 lg:bottom-4">
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar configuração
        </Button>
      </div>
    </form>
  )
}

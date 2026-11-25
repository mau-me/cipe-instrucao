'use client'

import { useEffect, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Copy, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import {
  gerarNovoCodigoCadastroAction,
  setCadastroPublicoAtivoAction,
  type CadastroPublicoPlain,
} from '@/actions/config-actions'
import { formatDate } from '@/lib/format'

export function CadastroPublicoForm({ config: inicial }: { config: CadastroPublicoPlain }) {
  const [config, setConfig] = useState(inicial)
  const [origem, setOrigem] = useState('')
  const [confirmarNovo, setConfirmarNovo] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => setOrigem(window.location.origin), [])

  const url = config.codigo && origem ? `${origem}/cadastro/${config.codigo}` : ''

  const alternar = (ativo: boolean) =>
    startTransition(async () => {
      const res = await setCadastroPublicoAtivoAction(ativo)
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      setConfig(res.config)
      toast.success(ativo ? 'Link de cadastro ligado' : 'Link de cadastro desligado')
    })

  const gerarNovo = () =>
    startTransition(async () => {
      const res = await gerarNovoCodigoCadastroAction()
      if ('error' in res) {
        toast.error(res.error)
        return
      }
      setConfig(res.config)
      setConfirmarNovo(false)
      toast.success('Novo link gerado. O anterior deixou de funcionar.')
    })

  const copiar = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copiado')
    } catch {
      toast.error('Não foi possível copiar. Selecione o link e copie manualmente.')
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Link de cadastro</CardTitle>
        <CardDescription>
          Link público para o policial preencher a própria ficha, sem login. Os envios ficam em Policiais ›
          Pré-cadastros até alguém revisar e aprovar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex min-h-11 items-center gap-3">
          <Switch id="cadastro-ativo" checked={config.ativo} onCheckedChange={alternar} disabled={pending} />
          <Label htmlFor="cadastro-ativo" className="text-base">
            {config.ativo ? 'Ligado: o link aceita envios' : 'Desligado: o link mostra "indisponível"'}
          </Label>
          {pending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        {url && (
          <div className="space-y-2">
            <Label htmlFor="cadastro-url">Link</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="cadastro-url"
                readOnly
                value={url}
                onFocus={(event) => event.target.select()}
                className="font-mono text-sm"
              />
              <Button type="button" variant="outline" onClick={copiar}>
                <Copy className="h-4 w-4" />
                Copiar
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="button" variant="ghost" onClick={() => setConfirmarNovo(true)} disabled={pending}>
            <RefreshCw className="h-4 w-4" />
            Gerar novo link
          </Button>
          {config.updatedAt && (
            <p className="text-xs text-muted-foreground">
              Alterado em {formatDate(config.updatedAt)}
              {config.updatedBy ? ` por ${config.updatedBy}` : ''}
            </p>
          )}
        </div>
      </CardContent>

      <AlertDialog open={confirmarNovo} onOpenChange={(open) => !pending && setConfirmarNovo(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gerar um novo link?</AlertDialogTitle>
            <AlertDialogDescription>
              O link atual deixa de funcionar na hora. Use isso se o link foi divulgado para quem não devia. Será
              preciso enviar o novo link aos policiais.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={gerarNovo} disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              Gerar novo link
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

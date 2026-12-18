import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AlteracaoCadastro } from '@/lib/atualizacao-cadastro'

export function AlteracoesCadastro({
  alteracoes,
  fotoEnviada,
}: {
  alteracoes: AlteracaoCadastro[]
  fotoEnviada: boolean
}) {
  return (
    <Card>
      <CardHeader>
        <Badge>Atualização</Badge>
        <CardTitle>O que muda na ficha</CardTitle>
        <CardDescription>
          O policial já tem ficha. O formulário abaixo junta os dados atuais com os enviados; corrija o que precisar
          antes de aprovar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {alteracoes.length === 0 && !fotoEnviada ? (
          <p className="text-sm text-muted-foreground">Os dados enviados são iguais aos da ficha atual.</p>
        ) : (
          <dl className="divide-y">
            {fotoEnviada && (
              <div className="py-2.5">
                <dt className="text-sm font-semibold">Foto</dt>
                <dd>Nova foto enviada</dd>
              </div>
            )}
            {alteracoes.map((item) => (
              <div key={item.rotulo} className="py-2.5">
                <dt className="text-sm font-semibold">{item.rotulo}</dt>
                <dd className="grid gap-1 break-words sm:grid-cols-2 sm:gap-4">
                  <p className="whitespace-pre-line text-muted-foreground">
                    <span className="text-xs">Antes: </span>
                    {item.antes || 'não informado'}
                  </p>
                  <p className="whitespace-pre-line font-medium">
                    <span className="text-xs font-normal text-muted-foreground">Depois: </span>
                    {item.depois || 'não informado'}
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  )
}

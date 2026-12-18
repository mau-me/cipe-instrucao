'use client'

import { useState, useTransition } from 'react'
import { ArrowRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FormField } from '@/components/app/FormField'
import { PolicialForm, type IdentificacaoCadastro } from '@/components/app/policiais/PolicialForm'
import { consultarMatriculaCadastroAction } from '@/actions/pre-cadastro-actions'
import type { CursoInteresseOpcao } from '@/actions/curso-interesse-actions'

const SEM_SUGESTOES = { pelotoes: [], funcoes: [], armamentos: [] }

interface CadastroPublicoClientProps {
  codigo: string
  cursosInteresse: CursoInteresseOpcao[]
}

export function CadastroPublicoClient({ codigo, cursosInteresse }: CadastroPublicoClientProps) {
  const [matricula, setMatricula] = useState('')
  const [erro, setErro] = useState<string>()
  const [identificacao, setIdentificacao] = useState<(IdentificacaoCadastro & { atualizacao: boolean }) | null>(null)
  const [pending, startTransition] = useTransition()

  function consultar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!matricula.trim()) {
      setErro('Informe sua matrícula')
      return
    }
    setErro(undefined)
    startTransition(async () => {
      const res = await consultarMatriculaCadastroAction(codigo, matricula)
      if ('error' in res) {
        setErro(res.error)
        return
      }
      setIdentificacao({
        matricula: res.matricula,
        nomeCompleto: res.nomeCompleto,
        nomeGuerra: res.nomeGuerra,
        patente: res.patente,
        atualizacao: res.atualizacao,
      })
      window.scrollTo({ top: 0 })
    })
  }

  if (identificacao) {
    const { atualizacao, ...dados } = identificacao
    return (
      <PolicialForm
        key={identificacao.matricula}
        sugestoes={SEM_SUGESTOES}
        cursosInteresseOpcoes={cursosInteresse}
        variante={{
          tipo: 'publico',
          codigo,
          identificacao: dados,
          atualizacao,
          onTrocarMatricula: () => {
            setIdentificacao(null)
            setMatricula('')
          },
        }}
      />
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Informe sua matrícula</CardTitle>
        <CardDescription>Se ainda não tem ficha, você vai completar a sua. Se já tem, pode atualizar seus dados.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={consultar} noValidate className="space-y-4">
          <FormField label="Matrícula" htmlFor="consulta-matricula" error={erro}>
            <Input
              id="consulta-matricula"
              value={matricula}
              onChange={(event) => setMatricula(event.target.value)}
              autoComplete="off"
              inputMode="numeric"
              autoFocus
            />
          </FormField>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            Continuar
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

import Link from 'next/link'
import { ArrowLeft, HeartPulse, ShieldAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FotoPolicial } from './FotoPolicial'
import { ArquivadoBadge, FichaIncompletaBadge, SituacaoBadge, TafBadge } from './StatusBadges'
import { PolicialAcoes } from './PolicialAcoes'
import { StatusParticipacaoBadge, ValidadeBadge } from '@/components/app/cursos/CursoBadges'
import type { PolicialPlain } from '@/actions/policial-actions'
import type { ParticipacaoPolicialItem } from '@/actions/turma-actions'
import type { AvaliacaoPlain } from '@/actions/avaliacao-actions'
import type { CursoInteresseOpcao } from '@/actions/curso-interesse-actions'
import { AvaliacoesPanel } from '@/components/app/avaliacoes/AvaliacoesPanel'
import { ESCOLARIDADE_OPTIONS, SEXO_OPTIONS, type TafIndice } from '@/lib/domain'
import { formatCpf } from '@/lib/cpf'
import { formatDate, formatMesAno, nomeExibicao, optionLabel } from '@/lib/format'
import type { TafStatus } from '@/lib/taf'

function Info({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-base">{value || value === 0 ? value : '—'}</dd>
    </div>
  )
}

function Bloco({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-2">{children}</dl>
      </CardContent>
    </Card>
  )
}

interface PolicialFichaProps {
  policial: PolicialPlain
  taf: TafStatus
  tafValidadeMeses: number
  participacoes: ParticipacaoPolicialItem[]
  avaliacoes: AvaliacaoPlain[]
  tafIndices: TafIndice[]
  cursosInteresse: CursoInteresseOpcao[]
}

export function PolicialFicha({
  policial,
  taf,
  tafValidadeMeses,
  participacoes,
  avaliacoes,
  tafIndices,
  cursosInteresse,
}: PolicialFichaProps) {
  const catalogo = new Map(cursosInteresse.map((curso) => [curso._id, curso]))
  const escolhidos = (policial.cursosInteresse ?? []).flatMap((id) => catalogo.get(id) ?? [])
  const contatos = policial.contatosEmergencia ?? []
  const saude = policial.saude ?? {}
  const temSaude = Object.values(saude).some(Boolean)

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <Link
        href="/policiais"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Policiais
      </Link>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-4">
            <FotoPolicial fotoId={policial.fotoId} nome={nomeExibicao(policial)} className="size-24 text-2xl sm:size-28" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-sm font-semibold text-muted-foreground">{policial.patente}</p>
              <h1 className="prefixo break-words text-[2.5rem]">{nomeExibicao(policial)}</h1>
              <p className="text-sm text-muted-foreground">{policial.nomeCompleto}</p>
              <p className="text-sm tabular-nums">Matrícula {policial.matricula}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <SituacaoBadge situacao={policial.situacao} />
                <TafBadge status={taf} />
                {policial.cadastroPendente && <FichaIncompletaBadge />}
                {policial.arquivado && <ArquivadoBadge />}
              </div>
            </div>
          </div>
          <PolicialAcoes
            id={policial._id}
            matricula={policial.matricula}
            nomeGuerra={nomeExibicao(policial)}
            arquivado={policial.arquivado}
          />
        </CardContent>
      </Card>

      <Tabs defaultValue="dados">
        <TabsList variant="line" className="h-11 w-full justify-start overflow-x-auto">
          <TabsTrigger value="dados" className="h-10 flex-none px-3">Dados</TabsTrigger>
          <TabsTrigger value="cursos" className="h-10 flex-none px-3">Cursos</TabsTrigger>
          <TabsTrigger value="taf" className="h-10 flex-none px-3">Avaliação física</TabsTrigger>
          <TabsTrigger value="saude" className="h-10 flex-none px-3">Saúde</TabsTrigger>
          <TabsTrigger value="interesses" className="h-10 flex-none px-3">Interesses</TabsTrigger>
        </TabsList>

        <TabsContent value="dados" className="space-y-4 pt-2">
          <Bloco title="Identificação">
            <Info label="CPF" value={formatCpf(policial.cpf)} />
            <Info label="Data de nascimento" value={formatDate(policial.dataNascimento)} />
            <Info label="Sexo" value={policial.sexo ? optionLabel(SEXO_OPTIONS, policial.sexo) : undefined} />
            <Info label="Tipo sanguíneo" value={policial.tipoSanguineo} />
          </Bloco>
          <Bloco title="Situação funcional">
            <Info label="Pelotão / equipe" value={policial.pelotao} />
            <Info label="Função" value={policial.funcao} />
            <Info label="Inclusão na PMBA" value={formatDate(policial.dataInclusaoPmba)} />
            <Info label="Apresentação na CIPE" value={formatDate(policial.dataApresentacaoCipe)} />
            <Info
              label="Nivelamento na CIPE"
              value={policial.nivelamentoCipe ? formatMesAno(policial.nivelamentoCipe) : 'Não nivelado'}
            />
          </Bloco>
          <Bloco title="Contato">
            <Info label="Telefone" value={policial.contato?.telefone} />
            <Info label="Email" value={policial.contato?.email} />
            <Info label="Cidade" value={policial.contato?.cidade} />
            <Info label="Bairro" value={policial.contato?.bairro} />
          </Bloco>
          <Card>
            <CardHeader>
              <CardTitle>Contatos de emergência</CardTitle>
            </CardHeader>
            <CardContent>
              {contatos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum contato de emergência registrado.</p>
              ) : (
                <ol className="divide-y">
                  {contatos.map((contato, indice) => (
                    <li key={indice} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="prefixo w-9 shrink-0 text-xl tabular-nums">{indice + 1}º</span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-medium">
                          {contato.nome || '—'}
                          {contato.parentesco && (
                            <span className="font-normal text-muted-foreground"> · {contato.parentesco}</span>
                          )}
                        </p>
                        {contato.telefone ? (
                          <a href={`tel:${contato.telefone}`} className="inline-flex min-h-11 items-center text-base tabular-nums hover:underline">
                            {contato.telefone}
                          </a>
                        ) : (
                          <p className="text-sm text-muted-foreground">Sem telefone</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
          <Bloco title="Formação e habilitações">
            <Info
              label="Escolaridade"
              value={
                policial.formacao?.escolaridade
                  ? optionLabel(ESCOLARIDADE_OPTIONS, policial.formacao.escolaridade)
                  : undefined
              }
            />
            <Info label="Curso superior" value={policial.formacao?.cursoSuperior} />
            <Info label="Categoria da CNH" value={policial.habilitacoes?.cnhCategoria} />
            <Info label="Validade da CNH" value={formatDate(policial.habilitacoes?.cnhValidade)} />
            <div className="space-y-1 sm:col-span-2">
              <dt className="text-xs font-medium text-muted-foreground">Armamentos habilitados</dt>
              <dd>
                {policial.habilitacoes?.armamentos?.length ? (
                  <ul className="flex flex-wrap gap-2">
                    {policial.habilitacoes.armamentos.map((item) => (
                      <li key={item}>
                        <Badge variant="outline">{item}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  '—'
                )}
              </dd>
            </div>
          </Bloco>
          {policial.observacoes && (
            <Card>
              <CardHeader>
                <CardTitle>Observações</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-base">{policial.observacoes}</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="cursos" className="space-y-4 pt-2">
          <Card>
            <CardHeader>
              <CardTitle>Cursos da CIPE</CardTitle>
            </CardHeader>
            <CardContent>
              {participacoes.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma participação em turmas da CIPE.</p>
              ) : (
                <ul className="divide-y">
                  {participacoes.map((item) => (
                    <li key={item._id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <Link
                          href={`/cursos/${item.cursoId}/turmas/${item.turmaId}`}
                          className="font-medium hover:underline"
                        >
                          {item.cursoSigla ? `${item.cursoSigla} · ${item.cursoNome}` : item.cursoNome}
                        </Link>
                        <div className="flex flex-wrap gap-1.5">
                          <StatusParticipacaoBadge status={item.status} />
                          {item.status === 'concluido' && <ValidadeBadge validoAte={item.validoAte} />}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {[
                          `Turma ${item.turmaCodigo}`,
                          item.cargaHoraria ? `${item.cargaHoraria} h` : null,
                          item.status === 'concluido' && item.dataConclusao
                            ? `Concluído em ${formatDate(item.dataConclusao)}`
                            : `Início em ${formatDate(item.dataInicio)}`,
                          item.status === 'concluido' && item.validoAte ? `Válido até ${formatDate(item.validoAte)}` : null,
                          item.certificadoNumero ? `Certificado ${item.certificadoNumero}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Cursos já realizados</CardTitle>
            </CardHeader>
            <CardContent>
              {policial.cursosExternos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum curso realizado fora da CIPE registrado.</p>
              ) : (
                <ul className="divide-y">
                  {policial.cursosExternos.map((curso) => (
                    <li key={curso.id} className="space-y-0.5 py-3 first:pt-0 last:pb-0">
                      <p className="font-medium">{curso.nome}</p>
                      <p className="text-sm text-muted-foreground">{curso.instituicao}</p>
                      <p className="text-sm text-muted-foreground">
                        {[
                          curso.cargaHoraria ? `${curso.cargaHoraria} h` : null,
                          curso.conclusao ? `Concluído em ${formatDate(curso.conclusao)}` : null,
                          curso.certificadoNumero ? `Certificado ${curso.certificadoNumero}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Sem detalhes'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="taf" className="space-y-4 pt-2">
          <AvaliacoesPanel
            policialId={policial._id}
            nomeGuerra={`${policial.patente} ${nomeExibicao(policial)}`}
            avaliacoes={avaliacoes}
            indices={tafIndices}
            taf={taf}
            validadeMeses={tafValidadeMeses}
          />
        </TabsContent>

        <TabsContent value="saude" className="space-y-4 pt-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HeartPulse className="h-5 w-5 text-primary" />
                Saúde
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                Dado sensível. Use apenas para fins de instrução e não compartilhe fora da coordenação.
              </p>
              {temSaude ? (
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Info label="Operadora do plano" value={saude.planoOperadora} />
                  <Info label="Plano" value={saude.planoNome} />
                  <Info label="Número da carteirinha" value={saude.planoCarteira} />
                  <Info label="Validade do plano" value={formatDate(saude.planoValidade)} />
                  <div className="sm:col-span-2">
                    <Info label="Alergias" value={saude.alergias} />
                  </div>
                  <div className="sm:col-span-2">
                    <Info label="Restrições para atividades" value={saude.restricoes} />
                  </div>
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">Nenhum dado de saúde registrado.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="interesses" className="space-y-4 pt-2">
          <Card>
            <CardHeader>
              <CardTitle>Cursos de interesse</CardTitle>
            </CardHeader>
            <CardContent>
              {escolhidos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum curso de interesse registrado.</p>
              ) : (
                <ol className="divide-y">
                  {escolhidos.map((curso, indice) => (
                    <li key={curso._id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <span className="prefixo w-9 shrink-0 text-xl tabular-nums">{indice + 1}º</span>
                      <div className="min-w-0 flex-1">
                        <Link href={`/cursos/interesse/${curso._id}`} className="font-medium hover:underline">
                          {curso.sigla ? `${curso.sigla} · ${curso.nome}` : curso.nome}
                        </Link>
                        <p className="text-sm text-muted-foreground">{curso.instituicao}</p>
                      </div>
                      {!curso.ativo && <Badge variant="outline">Inativo</Badge>}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

# Especificação — Sistema de Instrução da CIPE Polo Industrial

> Documento de referência para construir o sistema. Descreve objetivo, perfis, dados, regras,
> telas, arquitetura, identidade visual, segurança e o plano de implementação por fases.
> Fases entregues: **0** (base, login e usuários), **1** (fichas dos policiais), **2** (cursos, turmas
> e participações) e **3** (avaliação física, configurações do TAF e painel), além dos **cursos de
> interesse** ranqueados na ficha e o **cadastro público** da ficha (link + pré-cadastros). O que já existe e o que
> falta está resumido na [seção 13](#13-plano-de-implementação).

---

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Perfis e permissões](#2-perfis-e-permissões)
3. [Stack e arquitetura](#3-stack-e-arquitetura)
4. [Autenticação](#4-autenticação)
5. [Modelo de dados](#5-modelo-de-dados)
6. [Funcionalidades](#6-funcionalidades)
7. [Regras de negócio](#7-regras-de-negócio)
8. [Telas e navegação](#8-telas-e-navegação)
9. [Rotas, Server Actions e APIs](#9-rotas-server-actions-e-apis)
10. [Identidade visual](#10-identidade-visual)
11. [Segurança e LGPD](#11-segurança-e-lgpd)
12. [Armazenamento e limites](#12-armazenamento-e-limites)
13. [Plano de implementação](#13-plano-de-implementação)
14. [Configuração e deploy](#14-configuração-e-deploy)
15. [Decisões registradas](#15-decisões-registradas)

---

## 1. Visão geral

### Objetivo
Centralizar, para a **Coordenação de Instrução da CIPE Polo Industrial (PMBA)**, duas coisas que hoje
ficam espalhadas:

1. **Fichas individuais dos policiais**: foto, dados funcionais, contato, saúde (plano de saúde,
   restrições), habilitações, cursos realizados, cursos de interesse e histórico de avaliações físicas.
2. **Cursos e instruções ministrados pela CIPE**: catálogo de capacitações, turmas (edições) com
   datas e instrutores, e a participação de cada policial (conclusão, nota, frequência, número do
   certificado e validade).

### Público
- **Administrador** (coordenador de instrução): um usuário, gerencia também quem acessa o sistema.
- **Usuários** (demais membros da coordenação): operam o sistema no dia a dia.
- Os policiais do efetivo **não acessam** o sistema nesta versão; eles são o objeto das fichas.

### Problemas que resolve
- Saber rapidamente quem tem um curso (ex.: APH, tiro), quem está com a reciclagem vencida e quem
  está com o TAF desatualizado.
- Montar turmas e registrar a participação sem planilhas paralelas.
- Ter a ficha do policial completa e atualizada num só lugar, inclusive no celular.

### Fora de escopo (nesta versão)
- Acesso dos próprios policiais (autoatendimento).
- Integração com sistemas corporativos da PMBA.
- Escala de serviço, controle de férias ou de material.

---

## 2. Perfis e permissões

| Ação | Admin | Usuário |
|---|---|---|
| Entrar no sistema (login, primeiro acesso, alterar senha) | ✅ | ✅ |
| Ver painel, fichas, cursos, turmas e relatórios | ✅ | ✅ |
| Criar e editar fichas, avaliações físicas, cursos, turmas e participações | ✅ | ✅ |
| Arquivar, restaurar e excluir registros | ✅ | ✅ |
| Exportar relatórios e fichas | ✅ | ✅ |
| Gerenciar usuários (criar, editar, desativar, limpar senha) | ✅ | ⛔ |
| Configurar o TAF (validade e índices avaliados) | ✅ | ⛔ |
| Importar o efetivo por planilha | ✅ | ⛔ |
| Ver o registro de auditoria | ✅ | ⛔ |

- Papéis em `lib/roles.ts`: `admin` e `user`. Use `isAdmin(role)` para checar acesso.
- **A permissão é validada no servidor** (Server Actions e route handlers), não só na interface.
  - `requireAuth()`: qualquer usuário logado.
  - `requireAdmin()`: só admin.
- Rotas só de admin ficam em `ADMIN_PATHS` no `middleware.ts` (hoje `/usuarios` e `/configuracoes`;
  incluir `/importar` quando for criada). Server Actions só de admin usam `requireActiveAdmin()`.
- **Única rota pública além do login:** `/cadastro/[codigo]` (liberada no `middleware.ts`), onde o
  policial preenche a própria ficha. As actions dela, `consultarMatriculaCadastroAction` e
  `enviarPreCadastroAction`, são as **únicas sem sessão** e validam tudo sozinhas (seção 6.1c).

---

## 3. Stack e arquitetura

Mesma stack do sistema de viaturas, para reaproveitar conhecimento e componentes.

| Camada | Tecnologia |
|---|---|
| Framework | Next.js 14 (App Router) + TypeScript |
| UI | React 18, Tailwind CSS v4 (CSS-first), shadcn/ui estilo **base-nova** sobre `@base-ui/react` |
| Ícones / datas / toasts | lucide-react / date-fns (ptBR) / sonner |
| Tema | next-themes (claro, escuro, sistema) |
| Banco | MongoDB Atlas (driver oficial v7), banco **`cipe_instrucao`** no mesmo cluster do sistema de viaturas |
| Arquivos | GridFS (bucket `arquivos`) **somente para a foto do policial** |
| Validação | Zod v4 |
| Autenticação | JWT (`jose`) em cookie httpOnly + bcryptjs |
| Escrita | Server Actions (`'use server'`) |

### Estrutura de pastas

```
app/
  layout.tsx                 fontes, tema, fundo marpat, Toaster
  login/page.tsx             login (matrícula → senha / primeiro acesso / reset)
  cadastro/[codigo]/         ficha preenchida pelo próprio policial, sem login (pré-cadastro)
  (app)/layout.tsx           exige sessão e monta o layout com menu
  (app)/page.tsx             painel com indicadores (fase 3)
  (app)/policiais/...        fichas (fase 1)
  (app)/cursos/...           cursos, turmas e participações (fase 2)
  (app)/avaliacoes/          aplicação do TAF em lote (fase 3)
  (app)/configuracoes/       link de cadastro público e validade/índices do TAF (admin)
  (app)/usuarios/            gestão de usuários (admin)
  (app)/importar/...         importação do efetivo por CSV (admin, fase 1b, a fazer)
  api/auth/{me,logout}       sessão
  api/arquivos/[id]          foto do policial com sessão obrigatória (fase 1)
actions/                     Server Actions por domínio (policial, curso, turma, avaliacao, config, painel, auth)
components/app/              componentes de negócio, por domínio (policiais/, cursos/, avaliacoes/, configuracoes/)
components/ui/               shadcn base-nova
lib/                         mongodb, jwt, auth, roles, validation, domain, validade, reciclagem, utils…
scripts/                     seed do admin e criação de índices
docs/                        esta especificação
```

### Padrões
- Páginas são Server Components que buscam dados e passam para componentes client.
- Mutação sempre por Server Action, que segue esta ordem:
  1. valida a sessão;
  2. valida a entrada com Zod;
  3. grava;
  4. registra a auditoria;
  5. chama `revalidatePath`;
  6. devolve `{ success }` ou `{ error }`.
- Formulários longos (ficha) usam `useTransition` + chamada direta da action. Formulários simples
  podem usar `useFormState`/`useFormStatus` (já usados no login).
- Datas são gravadas como `Date` (UTC) e exibidas em `dd/MM/yyyy` com `date-fns`/`ptBR`.

---

## 4. Autenticação

Fluxo idêntico ao do sistema de viaturas. **Já implementado nesta pasta.**

1. **Matrícula:** o usuário informa a matrícula em `/login` e o `loginAction` verifica se ela existe e está ativa.
2. **Primeiro acesso** (`primeiroAcesso: true` ou sem senha): emite um token de *setup*
   (`purpose: 'setup'`, 10 min) e mostra o formulário de criação de senha (mínimo 8 caracteres,
   1 maiúscula, 1 número). O `setupPasswordAction` grava o hash bcrypt (custo 12) e cria a sessão.
3. **Acesso normal:** pede a senha, confere o bcrypt e cria a sessão de 7 dias (`JWT_EXPIRES_IN`).
4. **Esqueci a senha:** `requestPasswordResetAction` marca `resetRequested: true`. O admin vê o
   pedido na lista de usuários e usa "Limpar senha" (`adminClearUserPasswordAction`). No próximo
   login, o usuário define uma senha nova.
5. **Sessão:** cookie httpOnly `cipe_instrucao_session` (nome diferente do sistema de viaturas, para
   não haver conflito em `localhost`). `middleware.ts` redireciona quem não tem sessão para `/login`
   e bloqueia `ADMIN_PATHS` para quem não é admin.
6. **Sair:** `POST /api/auth/logout` apaga o cookie.

**Primeiro admin:** `npm run db:seed` (variáveis `SEED_ADMIN_*` no `.env.local`). Ele cria o
usuário com `role: 'admin'` e `primeiroAcesso: true`, e o índice único em `users.matricula`.

> O papel fica gravado no JWT. Se o papel de alguém mudar, isso só vale depois de um novo login.

---

## 5. Modelo de dados

Banco `cipe_instrucao`. Os tipos TypeScript correspondentes estão em `lib/domain.ts`, e as listas
de opções (situação, áreas, tipos de capacitação etc.) também ficam lá.

### 5.1 `users` (já implementado)
`matricula` (única), `nome`, `patente`, `email?`, `role: 'admin' | 'user'`, `passwordHash`,
`isActive`, `primeiroAcesso`, `resetRequested`, `createdAt`, `updatedAt`, `lastLoginAt?`,
`passwordChangedAt?`.

### 5.2 `policiais` — ficha individual

| Grupo | Campos | Observação |
|---|---|---|
| Identificação | `matricula` (única), `nomeCompleto`, `nomeGuerra`, `patente`, `cpf?`, `dataNascimento?`, `sexo?`, `tipoSanguineo?` | CPF validado (dígitos) e guardado só com números |
| Foto | `fotoId?` (GridFS) | comprimida no cliente (máx. 1280 px, JPEG ~80%) |
| Funcional | `situacao` (ativo, férias, licença, afastado, transferido, reserva), `dataInclusaoPmba?`, `dataApresentacaoCipe?`, `nivelamentoCipe?`, `pelotao?`, `funcao?` | situação padrão: ativo; `nivelamentoCipe` guarda mês/ano do nivelamento pela companhia (dia 1, 12:00 UTC; vazio = não nivelado); `pelotao` e `funcao` são texto livre (com sugestões dos valores já usados) |
| Contato | `contato.telefone?`, `contato.email?`, `contato.cidade?`, `contato.bairro?` | sem endereço completo (minimização) |
| Emergência | `contatosEmergencia[] { nome, parentesco, telefone }` | até 3, em ordem de acionamento; fichas antigas com `contatoEmergencia` (objeto único) são lidas como lista e migradas ao salvar |
| Formação | `formacao.escolaridade?`, `formacao.cursoSuperior?` | |
| Saúde | `saude.planoOperadora?`, `planoNome?`, `planoCarteira?`, `planoValidade?`, `alergias?`, `restricoes?` | **dado sensível** (ver seção 11) |
| Habilitações | `habilitacoes.cnhCategoria?`, `cnhValidade?`, `armamentos[]` (ex.: "Pistola .40", "Fuzil 5.56") | |
| Cursos externos | `cursosExternos[] { id, nome, instituicao, cargaHoraria?, conclusao?, certificadoNumero? }` | cursos **já realizados** fora da CIPE (PMBA ou outras instituições); certificado só pelo número de registro. No formulário, o curso é escolhido do catálogo `cursos_interesse` (nome e instituição copiados; só a data de conclusão é pedida, sem carga horária nem certificado) ou digitado em "Outro curso (não listado)" |
| Cursos de interesse | `cursosInteresse?: ObjectId[]` (ids de `cursos_interesse`) | cursos que o policial **quer fazer**, em ordem de prioridade: o índice 0 é o que ele mais quer |
| Avaliação física | `ultimaAvaliacaoFisica { avaliacaoId, data, resultado }` | cópia da mais recente, para listas e alertas |
| Outros | `observacoes?`, `arquivado` | |
| Carga | `cadastroPendente?: true` | ficha da carga inicial (só matrícula, nome completo e patente) que aguarda o policial completar pelo link público; sai ao aprovar o pré-cadastro ou ao salvar a ficha pelo formulário completo. Lista e ficha mostram o selo "Ficha incompleta" e, sem nome de guerra, exibem o nome completo |
| Auditoria | `createdAt`, `createdBy`, `updatedAt`, `updatedBy` | matrícula de quem alterou (`carga` nas fichas da carga inicial) |

Os cursos **feitos na CIPE** não ficam na ficha: são lidos de `participacoes` (5.6) e aparecem
juntos com os externos na aba "Cursos".

A lista de campos está **fechada** para a versão inicial (sem fardamento, RG, título de eleitor,
cursos de formação ou idiomas). A `matricula` do policial usa o mesmo formato de `users.matricula`,
para permitir no futuro vincular uma conta de acesso à ficha sem migração.

### 5.3 `avaliacoes_fisicas` — histórico
`policialId`, `data`, `resultado` (apto, apto com restrição,
inapto, dispensado), `indices` (mapa `chave → valor numérico`, conforme os índices configurados em
5.9), `conceito?`, `avaliador?`, `observacoes?`, auditoria.

- Toda avaliação física é um **TAF** (não há campo de tipo). Registros antigos com `tipo` perdem o
  campo ao serem editados.
- Ao criar, editar ou excluir uma avaliação, recalcular `policiais.ultimaAvaliacaoFisica`.
- Os índices **não são fixos no código**. O formulário mostra os índices ativos da configuração.
  Avaliações antigas guardam as chaves que tinham na época; se um índice for desativado, o valor
  continua no histórico, exibido com o rótulo salvo na configuração.

### 5.4 `cursos` — catálogo de capacitações
`nome`, `sigla?`, `tipo` (curso, instrução, estágio, treinamento, nivelamento, palestra), `area`,
`cargaHorariaPadrao?`, `ementa?`, `reciclagemMeses?` (validade da capacitação; vazio = não vence),
`ativo`, auditoria.

### 5.4b `cursos_interesse` — catálogo de cursos desejados
`nome`, `sigla?`, `instituicao` (PMBA, PRF, Exército…), `ativo`, auditoria. Cursos da PMBA ou de
outras instituições (PATAMO, COPES, COR, COPC…) que o policial pode escolher na ficha. Não confundir
com `cursos` (ministrados pela CIPE, com turmas) nem com `cursosExternos` (já concluídos fora). Admin e usuários mantêm o catálogo.

### 5.5 `turmas` — edições de um curso
`cursoId`, `codigo` (ex.: `2026/01`, único por curso), `dataInicio`, `dataFim?`, `local?`,
`cargaHoraria?` (padrão do curso), `instrutores[] { policialId?, nome }` (instrutor interno ou
externo), `vagas?`, `status` (planejada, em andamento, concluída, cancelada), `observacoes?`,
auditoria. Sem anexos de arquivo (plano de aula e listas ficam fora do sistema, para poupar o
armazenamento).

### 5.6 `participacoes` — policial em uma turma
`turmaId`, `cursoId` (copiado da turma para facilitar consultas), `policialId`, `status`
(inscrito, cursando, concluído, reprovado, desistente, ausente), `frequencia?` (%), `nota?`,
`dataConclusao?`, `validoAte?` (= `dataConclusao + curso.reciclagemMeses`), `certificadoNumero?`
(número de registro do certificado; **o PDF não é armazenado**), `observacoes?`, auditoria.

### 5.7 `audit_logs` — auditoria
`at`, `by` (matrícula; `cadastro_publico` nos envios pelo link), `action` (create, update, archive,
restore, delete, import, approve, reject), `entity` (inclui `configuracao` para mudanças no TAF e no
link de cadastro, `curso_interesse` para o catálogo de cursos de interesse e `pre_cadastro`),
`entityId`, `fields?` (nomes dos campos alterados, **sem os valores**, para não duplicar dado sensível).

### 5.8 GridFS — bucket `arquivos`
Guarda **apenas fotos de policiais**.
`metadata { contentType, tipo: 'foto', policialId | preCadastroId, enviadoPor }`. No mongodb v7, o
`contentType` vai em `metadata`. Ao trocar a foto, apagar a anterior. A foto de um pré-cadastro
aprovado passa a apontar para o `policialId` (`vincularFotoAoPolicial`); a de um rejeitado é apagada.

### 5.8b `pre_cadastros` — fichas enviadas pelo link público
`{ _id, tipo?: 'atualizacao', dados, policialId?, fotoId?, ipHash?, createdAt }`.
`policialId` aponta a ficha da carga (`cadastroPendente`) que o envio vai completar ou, com
`tipo: 'atualizacao'`, a ficha já completa que ele vai atualizar. Na atualização, `dados` traz só o que o
policial preencheu (`atualizacaoCadastroSchema`: igual ao `preCadastroSchema`, com `situacao` opcional).
`preCadastroSchema` é o `policialSchema` com `dados.cursosSugeridos[] { id, nome, sigla?, instituicao }`
(até `MAX_CURSOS_SUGERIDOS` = 5): cursos de interesse que o policial sugeriu por não estarem no catálogo.
Em `dados.cursosInteresse` eles aparecem, na posição escolhida, como `sugerido:<id>`.
`ipHash` = SHA-256 do IP + `JWT_SECRET` (limite de envios sem guardar o IP); fica vazio quando o
servidor não informa o IP. O documento é
**apagado** ao aprovar (completa a ficha da carga em `policiais`, ou cria uma ficha nos envios antigos sem
`policialId`) ou rejeitar; o histórico fica em `audit_logs`.

### 5.8c `consultas_cadastro` — limite de consultas de matrícula
`{ ipHash, at }`, um documento por consulta de matrícula no link público. Apagado sozinho após 1 h
(índice TTL); serve só para o limite `CONSULTAS_POR_IP_HORA`.

### 5.9 `configuracoes` — parâmetros ajustáveis
Documento `{ _id: 'cadastro_publico', ativo, codigo, updatedAt, updatedBy }`: liga/desliga o link
público e guarda o código secreto da URL (`randomBytes(18)` em base64url). Sem documento = desligado.

Documento `{ _id: 'taf' }`, editado pelo admin:

```js
{
  _id: 'taf',
  validadeMeses: 12,
  indices: [
    { chave: 'corrida_12min', rotulo: 'Corrida 12 min', unidade: 'm', ativo: true, ordem: 1 },
    { chave: 'flexoes', rotulo: 'Flexão de braços', unidade: 'rep', ativo: true, ordem: 2 },
    { chave: 'abdominais', rotulo: 'Abdominal', unidade: 'rep', ativo: true, ordem: 3 },
    { chave: 'barra', rotulo: 'Barra fixa', unidade: 'rep', ativo: true, ordem: 4 }
  ],
  updatedAt, updatedBy
}
```

- Se o documento não existir, usar os valores acima como padrão (`lib/domain.ts`,
  `TAF_CONFIG_PADRAO`).
- A `chave` é gerada a partir do rótulo na criação e **não muda depois** (as avaliações gravadas
  dependem dela). Excluir um índice = desativá-lo.

### 5.10 Índices

| Coleção | Índice |
|---|---|
| `users` | `{ matricula: 1 }` único |
| `policiais` | `{ matricula: 1 }` único; `{ nomeGuerra: 1 }`; `{ situacao: 1, arquivado: 1 }`; `{ 'ultimaAvaliacaoFisica.data': 1 }`; `{ cursosInteresse: 1 }` |
| `avaliacoes_fisicas` | `{ policialId: 1, data: -1 }` |
| `cursos` | `{ nome: 1 }` |
| `cursos_interesse` | `{ ativo: 1, nome: 1 }` |
| `turmas` | `{ cursoId: 1, codigo: 1 }` único; `{ dataInicio: -1 }` |
| `participacoes` | `{ turmaId: 1, policialId: 1 }` único; `{ policialId: 1 }`; `{ cursoId: 1, validoAte: 1 }` |
| `pre_cadastros` | `{ 'dados.matricula': 1 }` único; `{ ipHash: 1, createdAt: -1 }` |
| `consultas_cadastro` | `{ at: 1 }` com TTL de 3600 s; `{ ipHash: 1, at: -1 }` |
| `audit_logs` | `{ entity: 1, entityId: 1, at: -1 }` |

Criados por `npm run db:indexes` (`scripts/create-indexes.mjs`, idempotente).

---

## 6. Funcionalidades

Status: ✅ pronto nesta pasta · 🔮 a construir. Prioridade: P0 (essencial) a P3 (desejável).

### 6.0 Base (✅, fase 0)
Login completo, layout responsivo (cabeçalho, menu lateral no desktop, barra inferior no celular),
tema claro/escuro, identidade visual, gestão de usuários (admin), painel com atalhos e páginas
iniciais de Policiais e Cursos.

### 6.1 Policiais — fichas (✅ P0, fase 1)
- **Lista** (`/policiais`):
  - busca por nome, nome de guerra ou matrícula;
  - filtros por situação, pelotão, TAF em dia/vencido/sem registro, curso concluído (fase 2) e
    "mostrar só arquivadas";
  - cards no celular e tabela no desktop, com foto, patente + nome de guerra, matrícula, situação e
    selos de TAF e de reciclagem vencida (fase 2).
- **Cadastro e edição** (`/policiais/novo`, `/policiais/[id]/editar`):
  - formulário em seções (Identificação, Funcional com nivelamento na CIPE, Contato, Contatos de
    emergência (até 3), Formação, Saúde, Habilitações, Cursos já realizados, Cursos de interesse,
    Observações);
  - foto pela câmera ou galeria, com compressão (`compressImage` em `lib/utils.ts`) e a orientação
    "Foto Fardado com Uniforme C4, Sem Cobertura e Sem Colete";
  - em Cursos já realizados, cada curso é escolhido do catálogo de cursos de interesse ou como
    "Outro curso (não listado)", com nome e instituição digitados. Do catálogo, só a data de
    conclusão é pedida; em "Outro", também carga horária e nº do certificado.
- **Ficha** (`/policiais/[id]`), com cabeçalho (foto, patente, nome de guerra, matrícula, situação)
  e abas:
  - **Dados:** identificação, funcional (com nivelamento), contato, contatos de emergência, formação,
    habilitações.
  - **Cursos:** participações em turmas da CIPE + cursos já realizados fora dela, com status, carga horária e validade.
  - **Avaliação física:** histórico e a última em destaque.
  - **Saúde:** plano e restrições (dado sensível).
  - **Interesses:** cursos de interesse em ordem de prioridade.
- **Arquivar/restaurar** (sai das listas, mas mantém o histórico) e **excluir** (confirmação digitando
  a matrícula; apaga foto, avaliações e participações).

**Implementação (fase 1):**
- Formulário único para cadastro e edição (`components/app/policiais/PolicialForm.tsx`):
  - estado controlado, enviado como JSON em `FormData` (`dados`) junto com a foto;
  - validado com `policialSchema` no cliente (erros por campo) e de novo no servidor.
- Pelotão, função e armamentos sugerem os valores já cadastrados (`datalist`).
- Toda sessão de Server Action passa por `requireActiveUser()`: além do JWT, confere no banco se o
  usuário ainda está ativo.
- A auditoria grava em `audit_logs` os nomes dos campos alterados em cada edição.

### 6.1c Cadastro público da ficha (✅)
- **Link** (`/configuracoes`, admin, card "Link de cadastro"): liga/desliga, mostra a URL
  `/cadastro/<codigo>` com botão de copiar e permite **gerar um novo link** (o anterior para na hora).
- **Carga inicial:** o efetivo é inserido direto no banco só com `matricula`, `nomeCompleto` e
  `patente`; `npm run db:carga` (`scripts/normalizar-carga.mjs`, idempotente) completa esses documentos
  (situação ativo, listas e objetos vazios, auditoria `carga`, `cadastroPendente: true`) e lista as
  patentes fora de `PATENTE_OPTIONS` para correção manual.
- **Formulário público em duas etapas** (`/cadastro/[codigo]`, sem login, `CadastroPublicoClient`):
  1. o policial informa a matrícula (`consultarMatriculaCadastroAction`). Ficha da carga com
     `cadastroPendente` segue para o primeiro cadastro; ficha já completa segue para a **atualização**.
     Recusas: "Matrícula não encontrada", "Esta ficha está arquivada" e "Sua ficha já foi enviada e
     aguarda revisão". Devolve **só** nome completo, nome de guerra e patente. Limite de `CONSULTAS_POR_IP_HORA` (60) consultas por IP por hora (`consultas_cadastro`);
  2. o mesmo `PolicialForm` em modo `publico`, com a matrícula travada (botão "Trocar"), nome completo e
     patente preenchidos e editáveis, e todas as seções da ficha; o catálogo de cursos de interesse mostra só os ativos e sem a opção de
  cadastrar curso, mas com **"Meu curso não está na lista"** (até 5 sugestões, que entram no ranking
  com o selo "Sugerido · aguarda validação"); sem sugestões de pelotão/função/armamento; declaração obrigatória de veracidade e
  autorização; ao enviar, mostra "Ficha enviada!". Link errado ou desligado → "Link indisponível".
- **Proteções do envio** (`enviarPreCadastroAction`): link ativo e código conferido em tempo
  constante; campo-isca (honeypot) escondido; Zod; foto com o mesmo limite da ficha; até
  `CADASTRO_POR_IP_HORA` (30) envios por IP por hora (folga para um pelotão preencher na mesma rede;
  sem IP identificável o limite não se aplica, para não somar todos os envios num só) e no máximo `MAX_PRE_CADASTROS_PENDENTES` (300)
  pendentes; a matrícula precisa ter ficha e não ter outro envio aguardando revisão.
- **Atualização pelo policial** (ficha já completa): os dados gravados **não são exibidos** (a matrícula
  não prova identidade). Ele preenche só o que mudou; campo em branco mantém o valor atual. Armamentos,
  cursos realizados, cursos de interesse e observações são somados aos atuais (os interesses enviados
  entram no topo do ranking); contatos de emergência substituem os atuais. Envio sem nenhuma mudança é
  recusado. Para apagar uma informação, só pela coordenação.
- **Revisão da atualização:** entra na mesma lista com o selo "Atualização". A tela mostra "O que muda na
  ficha" (antes e depois) e o formulário com a ficha atual já mesclada (`lib/atualizacao-cadastro.ts`).
  Aprovar atualiza a mesma ficha e troca a foto, se enviada ("Descartar foto enviada" mantém a atual);
  rejeitar não altera a ficha. A auditoria grava só os campos alterados.
- **Revisão** (`/policiais/pre-cadastros`, logado): lista dos pendentes (também sinalizada em
  Policiais e no Painel). Em `/policiais/pre-cadastros/[id]` o formulário vem preenchido, pode ser
  corrigido e a aprovação **completa a ficha da carga** (mesmo id, com a foto, sem `cadastroPendente`);
  se a ficha já tiver sido completada pela coordenação, a aprovação é recusada. **"Rejeitar"** apaga
  dados e foto.
  Cursos sugeridos aparecem com o selo "Novo · entra no catálogo ao aprovar" e podem ser editados,
  removidos ou trocados por um curso existente; ao aprovar, cada um entra no catálogo `cursos_interesse`
  (ou reaproveita um curso com mesmo nome e instituição) e a ficha guarda o id na mesma posição. Ao
  rejeitar, nada entra no catálogo. A lista sinaliza os pré-cadastros com cursos sugeridos.
  Criar ficha manual com matrícula que tem pré-cadastro pendente é recusado (revise o pré-cadastro).

### 6.1b Importação do efetivo (🔮 P1, logo após a fase 1)
O efetivo atual está numa planilha que será exportada depois. Importação por **CSV** em `/importar`
(admin):

1. Baixar o modelo CSV com as colunas aceitas: `matricula`, `nome_completo`, `nome_guerra`,
   `patente`, `cpf`, `data_nascimento` (dd/mm/aaaa), `sexo`, `tipo_sanguineo`, `situacao`,
   `pelotao`, `funcao`, `telefone`, `email`, `data_inclusao_pmba`, `data_apresentacao_cipe`.
2. Enviar o arquivo e ver uma **prévia**: linhas válidas, linhas com erro (motivo por linha) e
   matrículas que já existem.
3. Escolher, para matrículas existentes, **ignorar** ou **atualizar** os campos preenchidos.
4. Confirmar. A importação grava em lote, registra um único `audit_log` (`action: 'import'`) e mostra
   o resumo.

- Separador `;` ou `,`, codificação UTF-8 (com BOM do Excel), cabeçalho obrigatório.
- Campos fora do modelo são ignorados. Foto, saúde e cursos não entram pela planilha.
- Antes de implementar, conferir a planilha real para ajustar os nomes das colunas.

Cursos e instruções **não** terão importação: serão cadastrados manualmente.

### 6.2 Cursos, turmas e participações (✅ P0, fase 2)
- **Catálogo** (`/cursos`): lista com busca e filtros por tipo, área e ativo; cadastro e edição de curso.
- **Curso** (`/cursos/[id]`): dados, turmas (da mais recente para a mais antiga) e indicadores
  (total de concluintes, quantos com a capacitação válida/vencida).
- **Turma** (`/cursos/[id]/turmas/[turmaId]`):
  - dados, instrutores e lista de participantes (com o número do certificado de cada um);
  - **adicionar participantes em lote** (busca com seleção múltipla);
  - **lançamento rápido** de status, frequência e nota em tabela editável;
  - ao concluir a turma, quem não teve status definido passa a "concluído" (com confirmação).

**Implementação (fase 2):**
- Rotas: `/cursos`, `/cursos/novo`, `/cursos/[id]`, `/cursos/[id]/editar`, `/cursos/[id]/turmas/nova`,
  `/cursos/[id]/turmas/[turmaId]` e `/cursos/[id]/turmas/[turmaId]/editar`.
- **Curso:** sem turmas, pode ser excluído; com turmas, só desativado (e reativado). Curso inativo
  não aceita turma nova. Mudar a reciclagem recalcula `validoAte` de todas as participações concluídas.
- **Indicadores do curso:** contam cada policial uma vez (a conclusão mais recente), ignorando fichas
  arquivadas. "Ver quem concluiu" abre `/policiais?curso=<id>`.
- **Turma:**
  - o código é sugerido como `<ano>/<nn>` (próximo número do ano no curso);
  - a carga horária vazia usa a padrão do curso;
  - instrutores vêm da lista de policiais (gravam `policialId`) ou são digitados (externos);
  - o formulário só alterna entre planejada e em andamento; concluir, cancelar e reabrir são botões
    próprios. Concluir pede a data de término;
  - excluir a turma exige digitar o código e apaga as participações.
- **Participantes:**
  - a adição em lote filtra por nome/matrícula e pelotão, marca vários e ignora quem já está na
    turma. Entram como "inscrito" (ou "cursando", se a turma já começou);
  - o número de vagas só gera aviso, não bloqueia;
  - o lançamento rápido edita status, frequência, nota, data de conclusão e nº do certificado de
    cada um, com "marcar todos como"; só as linhas alteradas são enviadas;
  - sem data de conclusão, vale o término da turma (ou hoje).
- **Ficha do policial:** a aba Cursos lista as participações (status, conclusão, validade, certificado),
  com link para a turma. A lista de policiais mostra "Reciclagem vencida" quando a conclusão mais
  recente de algum curso com reciclagem já venceu.

### 6.2b Cursos de interesse (✅)
- **Na ficha** (formulário, seção "Cursos de interesse"): escolher cursos do catálogo e ordená-los do
  que o policial mais quer fazer (1º) ao que menos quer, com botões subir/descer/remover. Sem limite
  de quantidade. "Cadastrar curso no catálogo" abre um diálogo e já adiciona o curso novo ao final.
- **Na aba Interesses** da ficha: a lista numerada, com link para o curso.
- **Catálogo e demanda** (`/cursos/interesse`, alternância no topo de `/cursos`): busca, cadastro e,
  por curso, quantos policiais escolheram, quantos o puseram em 1º e a posição média (fichas
  arquivadas não contam).
- **Curso** (`/cursos/interesse/[id]`): os policiais que o escolheram, ordenados pela posição, com
  link para a ficha; editar, desativar/reativar e excluir.
- Sem escolhas, o curso pode ser excluído; escolhido por alguma ficha, só desativado. Curso inativo
  some do seletor, mas continua nas fichas que já o têm (selo "Inativo").
- Ao salvar a ficha, ids que não existem mais no catálogo são descartados, mantendo a ordem.

### 6.3 Avaliação física (✅ P1, fase 3)
- Lançar avaliação pela ficha do policial e em lote ("aplicação do TAF": data + lista de policiais,
  com uma linha por policial e uma coluna por índice ativo).
- **Configurações do TAF** (`/configuracoes`, admin): validade em meses e lista de índices
  (adicionar, renomear rótulo/unidade, reordenar, ativar/desativar).
- O painel mostra quem está com o TAF vencido.

**Implementação (fase 3):**
- **Ficha, aba Avaliação física:** última avaliação em destaque (data, resultado, índices, avaliador)
  e histórico, com lançar, editar e excluir. O formulário mostra os índices ativos e, ao editar, também
  os desativados que já têm valor naquela avaliação.
- **Aplicação do TAF** (`/avaliacoes`, também na barra inferior como "TAF"): data e avaliador
  uma vez; policiais adicionados pelo seletor (busca e pelotão) ou pelo atalho "quem está sem TAF em
  dia"; uma linha por policial com resultado e um campo por índice ativo; "marcar todos como".
  Todas as linhas exigem resultado; índices em branco ficam sem valor.
- A data da avaliação não pode ser no futuro. O servidor descarta chaves de índice que não existem
  na configuração.
- Criar, editar ou excluir recalcula `policiais.ultimaAvaliacaoFisica` (a mais recente por data).
- **Configurações** (`/configuracoes`, admin): validade de 1 a 60 meses; índices com nome, unidade,
  ativo e ordem (setas). A chave é gerada do nome na criação (`slug`, com sufixo se repetir) e nunca
  muda. Índice salvo não é apagado, só desativado; nomes repetidos são recusados. Grava em
  `audit_logs` com `entity: 'configuracao'` e `entityId: 'taf'`.

### 6.4 Painel com indicadores (✅ P1, fase 3)
- efetivo ativo e quantos estão afastados;
- TAF vencido ou sem registro;
- capacitações com reciclagem vencida ou vencendo em 60 dias;
- próximas turmas e turmas em andamento;
- cobertura por área (ex.: % do efetivo com APH válido).

Cada indicador leva para a lista já filtrada.

**Implementação (fase 3):**
- `getIndicadoresAction()` (`actions/painel-actions.ts`), sempre calculado na hora.
- TAF e reciclagem contam só o **efetivo ativo** (situação "ativo", ficha não arquivada), conforme a
  regra 7.
- Reciclagem: para cada policial e curso vale a conclusão mais recente (`lib/reciclagem.ts`, mesma
  lógica do selo da lista). O painel mostra quantos policiais têm alguma vencida ou vencendo e uma
  tabela com os cursos mais afetados.
- Links: `/policiais?situacao=ativo&taf=vencido`, `...&taf=sem_registro`, `...&reciclagem=vencida`,
  `...&reciclagem=vencendo`. A lista de policiais lê `situacao`, `taf`, `curso` e `reciclagem` da URL
  e ganhou o filtro "Reciclagem".
- Cobertura por área: áreas com curso ativo no catálogo; % do efetivo ativo com ao menos uma
  capacitação não vencida em curso da área. Cada linha leva a `/cursos?area=<área>`.
- Turmas: em andamento e as 5 próximas planejadas, com o número de participantes.

### 6.5 Relatórios e exportação (🔮 P2, fase 4)
- CSV de policiais com filtros, participantes de uma turma e cursos por policial.
- Ficha individual para impressão/PDF (página com estilo de impressão).
- Lista de presença da turma para impressão.

### 6.6 Auditoria (🔮 P2, fase 4)
Tela só para admin, com quem alterou o quê e quando, filtrável por policial, usuário e período.

### 6.7 PWA e uso offline (🔮 P3, fase 5)
Instalar no celular. Se usar `next-pwa`, manter `disable` em desenvolvimento, como no sistema de
viaturas: o service worker em dev recarrega a página e apaga formulários.

---

## 7. Regras de negócio

1. **Matrícula:** é única entre os policiais, gravada em maiúsculas e sem espaços.
2. **CPF:** é opcional; quando informado, precisa ter dígitos verificadores válidos e é gravado só com números.
3. **TAF em dia:** a última avaliação precisa ter menos de `configuracoes.taf.validadeMeses` (padrão
   **12 meses**, ajustável pelo admin). Sem avaliação, aparece como "sem registro". Mudar a validade
   recalcula os alertas na hora (o cálculo é feito na consulta, não gravado).
4. **Validade de curso:** `validoAte = dataConclusao + reciclagemMeses`. Fica "vencida" se
   `validoAte < hoje` e "vencendo" se faltam menos de 60 dias.
5. **Participação** é única por turma e policial. Um policial arquivado não pode ser adicionado a turmas novas.
6. **Turma cancelada** não aceita participantes novos. **Turma concluída** exige `dataFim`.
7. **Situação ≠ ativo** não impede consulta nem lançamento de histórico; só tira o policial dos indicadores de efetivo ativo.
8. **Exclusão de curso** só é possível sem turmas. Com turmas, ele é desativado (`ativo: false`).
9. **Toda mutação** grava `updatedBy`/`updatedAt` e um registro em `audit_logs`.
10. **Arquivos:** só a foto do policial (JPEG, PNG ou WEBP), até 2 MB depois da compressão
    (`MAX_PHOTO_SIZE_MB`). Certificados são registrados apenas pelo número.
11. **Índice do TAF:** a chave é imutável; desativar não apaga valores de avaliações antigas.
12. **Importação:** matrícula é a chave; uma linha com matrícula repetida no mesmo arquivo invalida
    as duas.

---

## 8. Telas e navegação

Menu lateral (desktop): **Painel**, **Policiais**, **Cursos e instruções**, **Aplicação do TAF** e,
para admin, **Usuários** e **Configurações**. Barra inferior (celular): Painel, Policiais,
Cursos e TAF.

```
Policiais (celular)               Ficha (celular)
┌──────────────────────────┐      ┌──────────────────────────┐
│ ▣ Instrução     ☀ ⎋      │      │ ← Policiais               │
│ Policiais     [+ Nova]   │      │ [foto] SD Fulano          │
│ [buscar nome/matrícula ] │      │        ALMEIDA            │  ← nome de guerra em destaque
│ [Situação ▾] [Filtros ▾] │      │        123456 · Ativo     │
│ ┌──────────────────────┐ │      │ Dados Cursos TAF Saúde …  │
│ │[f] SD ALMEIDA        │ │      │ ┌──────────────────────┐ │
│ │    123456 · Ativo    │ │      │ │ Último TAF 03/2026   │ │
│ │    TAF vencido       │ │      │ │ Apto                 │ │
│ └──────────────────────┘ │      │ └──────────────────────┘ │
│ Painel  Policiais Cursos │      │ [Editar ficha]            │
└──────────────────────────┘      └──────────────────────────┘
```

- **Destaque:** o nome de guerra é o elemento principal da ficha (classe `.prefixo`, herdada do
  sistema de viaturas, condensada em verde-noite), como o nome no peito da farda.
- Alinhamento à esquerda nas telas internas; login centralizado.
- Lista vazia sempre com uma ação ("Cadastrar a primeira ficha").

---

## 9. Rotas, Server Actions e APIs

### Páginas
| Rota | Acesso | Fase |
|---|---|---|
| `/login` | público | ✅ |
| `/cadastro/[codigo]` (ficha preenchida pelo policial) | público, com código válido | ✅ |
| `/` (painel com indicadores) | logado | ✅ |
| `/policiais`, `/policiais/novo`, `/policiais/[id]`, `/policiais/[id]/editar` | logado | ✅ |
| `/policiais/pre-cadastros`, `/policiais/pre-cadastros/[id]` | logado | ✅ |
| `/cursos`, `/cursos/novo`, `/cursos/[id]`, `/cursos/[id]/editar` | logado | ✅ |
| `/cursos/[id]/turmas/nova`, `/cursos/[id]/turmas/[turmaId]`, `/cursos/[id]/turmas/[turmaId]/editar` | logado | ✅ |
| `/cursos/interesse`, `/cursos/interesse/[id]` (cursos de interesse e demanda) | logado | ✅ |
| `/avaliacoes` (aplicação do TAF em lote) | logado | ✅ |
| `/relatorios` | logado | 4 |
| `/usuarios` | admin | ✅ |
| `/importar` | admin | 1b |
| `/configuracoes` | admin | ✅ |
| `/auditoria` | admin | 4 |

### Server Actions
| Arquivo | Actions |
|---|---|
| `actions/auth-actions.ts` ✅ | `loginAction`, `setupPasswordAction`, `logoutAction`, `changePasswordAction`, `requestPasswordResetAction`, `createUserAction`, `updateUserAction`, `deleteUserAction`, `listUsersAction`, `adminClearUserPasswordAction` |
| `actions/policial-actions.ts` ✅ | `listPoliciaisAction(filtros)`, `getPolicialAction(id)`, `listSugestoesAction()` (pelotões, funções e armamentos já usados), `createPolicialAction(formData)`, `updatePolicialAction(id, formData)` (a foto vai no mesmo `FormData`: `foto` ou `removerFoto=1`), `archivePolicialAction(id)`, `restorePolicialAction(id)`, `deletePolicialAction(id, matriculaConfirmacao)` |
| `actions/avaliacao-actions.ts` ✅ | `listAvaliacoesAction(policialId)`, `createAvaliacaoAction(policialId, dados)`, `createAvaliacoesEmLoteAction(dados)`, `updateAvaliacaoAction(id, dados)`, `deleteAvaliacaoAction(id)` |
| `actions/curso-actions.ts` ✅ | `listCursosAction(filtros)`, `listCursosOpcoesAction()`, `getCursoAction(id)` (curso, turmas e indicadores), `createCursoAction`, `updateCursoAction`, `setCursoAtivoAction`, `deleteOrDeactivateCursoAction` |
| `actions/curso-interesse-actions.ts` ✅ | `listCursosInteresseAction()` (catálogo com demanda), `listCursosInteresseOpcoesAction()`, `getCursoInteresseAction(id)` (curso e interessados), `createCursoInteresseAction`, `updateCursoInteresseAction`, `setCursoInteresseAtivoAction`, `deleteOrDeactivateCursoInteresseAction` |
| `actions/turma-actions.ts` ✅ | `getTurmaAction`, `sugerirCodigoTurmaAction`, `listPoliciaisOpcoesAction`, `createTurmaAction`, `updateTurmaAction`, `concluirTurmaAction(turmaId, dataFim?)`, `cancelarTurmaAction`, `reabrirTurmaAction`, `deleteTurmaAction(turmaId, codigoConfirmacao)`, `addParticipantesAction(turmaId, policialIds[])`, `updateParticipacoesAction(turmaId, linhas[])`, `removeParticipacaoAction`, `listParticipacoesPolicialAction(policialId)` |
| `actions/importacao-actions.ts` | `previewImportacaoAction(formData)`, `confirmarImportacaoAction(previewId, modo)` (admin) |
| `actions/config-actions.ts` ✅ | `getTafConfigAction()`, `updateTafConfigAction(dados)`, `getCadastroPublicoConfigAction()`, `setCadastroPublicoAtivoAction(ativo)`, `gerarNovoCodigoCadastroAction()` (admin) |
| `actions/pre-cadastro-actions.ts` ✅ | `consultarMatriculaCadastroAction(codigo, matricula)` e `enviarPreCadastroAction(codigo, formData)` (**públicas**), `listPreCadastrosAction()`, `contarPreCadastrosAction()`, `getPreCadastroAction(id)`, `aprovarPreCadastroAction(id, formData)`, `rejeitarPreCadastroAction(id)` |
| `actions/painel-actions.ts` ✅ | `getIndicadoresAction()` |
| `actions/audit-actions.ts` | `listAuditLogsAction(filtros)` (admin) |

### Route handlers
| Rota | Descrição |
|---|---|
| `GET /api/auth/me` ✅ | usuário da sessão |
| `POST /api/auth/logout` ✅ | apaga o cookie |
| `GET /api/arquivos/[id]` ✅ | foto do policial do GridFS **com sessão obrigatória** e `Cache-Control: private` |
| `GET /api/importar/modelo.csv` | modelo de planilha para importação (admin) |
| `GET /api/relatorios/[tipo].csv` | exportações CSV (fase 4) |

---

## 10. Identidade visual

Herdada do sistema de viaturas e **já aplicada** em `app/globals.css` e `app/layout.tsx`.

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `primary` (verde-noite) | `#15281E` | `#8DB39A` | ação principal, item ativo, nome de guerra |
| `brand` (couro do brasão) | `#7A4524` | `#C08A5E` | faixa de identidade (`.faixa-marpat`) |
| `warning` (sol do brasão) | `#B05515` | `#E59145` | alertas: TAF vencido, reciclagem vencendo |
| `destructive` | `#B42318` | `#F06A5B` | excluir e erros |
| `background` | `#F1F2EC` | `#0F1411` | fundo |

- **Tipografia:**
  - Barlow no texto;
  - Barlow Semi Condensed em títulos, números e no destaque `.prefixo`;
  - carregadas via `next/font/google`.
- **Fundo:** tecido marpat da farda das CIPEs (`.marpat-fundo`), com véu ajustável em `--marpat-veu`.
  Cards e painéis são sólidos.
- **Toque:** botões, campos e selects com 44 px de altura; texto de campos com 16 px (evita zoom no iOS).
- **Componentes:** shadcn base-nova sobre `@base-ui/react`.
  - `<Button render={...}>`, não `asChild`.
  - Componentes usados como `render` precisam de `React.forwardRef` (React 18).
  - Para painéis com conteúdo livre, use `Popover`, não `DropdownMenu`.
- **Selos:** `Badge` com as variantes `default`, `secondary`, `outline`, `destructive` e `warning`.
- **Textos:** pt-BR, frases em caixa normal, verbos de ação nos botões ("Salvar ficha", "Adicionar
  participantes"), sem rótulos em caixa alta.

---

## 11. Segurança e LGPD

O sistema guarda **dados pessoais** (CPF, contato, foto) e **dados pessoais sensíveis** (saúde).

- **Finalidade e base legal:** gestão da capacitação e da aptidão do efetivo pela unidade, no
  exercício de atribuições legais da administração pública (LGPD art. 7º, III, e art. 11, II, "b").
  Confirmar com a assessoria jurídica/encarregado de dados da PMBA.
- **Minimização:** sem endereço completo, sem dados bancários, sem diagnóstico médico (só
  "restrições" e alergias relevantes para a instrução).
- **Acesso:**
  - somente usuários autenticados, com uma exceção: o link de cadastro público (`/cadastro/[codigo]`),
    que grava um pré-cadastro e só mostra nome completo, nome de guerra e patente de quem informa a
    matrícula de uma ficha não arquivada (com limite de consultas por IP). O código pode ser trocado e o
    link desligado pelo admin; os envios passam por revisão antes de virar ficha;
  - **arquivos nunca públicos**: `/api/arquivos/[id]` exige sessão. Isso é diferente do sistema de
    viaturas, onde `/api/photos` é público.
- **Auditoria:** toda alteração gera um registro em `audit_logs`, sem copiar valores sensíveis.
- **Senhas:** bcrypt custo 12; JWT com `JWT_SECRET` longo e aleatório; cookie httpOnly, `secure` em
  produção e `sameSite=lax`.
- **Exclusão:** ao excluir uma ficha, apagar também a foto, as avaliações e as participações.
- **Busca segura:** termos de busca escapados com `escapeRegExp` (`lib/utils.ts`) antes de ir para `$regex`.
- **Backups:** habilitar no Atlas. Exportações CSV contêm dado pessoal e devem ser tratadas como
  documento restrito.

---

## 12. Armazenamento e limites

O plano gratuito do Atlas tem **512 MB por cluster**, agora **dividido com o sistema de viaturas**.

| Item | Tamanho estimado | Volume | Total |
|---|---|---|---|
| Foto do policial (comprimida) | ~200 KB | 300 policiais | ~60 MB |
| Documentos (fichas, avaliações, turmas, participações, logs) | ~2 KB | ~20 mil | ~40 MB |
| Pré-cadastros pendentes (com foto) | ~200 KB | até 300 | ~60 MB no pior caso, liberados ao aprovar/rejeitar |

- Com certificados registrados só pelo número e sem anexos, o sistema deve ficar abaixo de
  **~100 MB** mesmo com anos de histórico.
- Acompanhar o uso pelo painel do Atlas. Uma tela de armazenamento no estilo da que existe no
  sistema de viaturas pode ser portada se necessário.

---

## 13. Plano de implementação

### Situação em 24/11/2026

**Pronto (fases 0 a 3):**
- Login por matrícula, primeiro acesso, troca e redefinição de senha; gestão de usuários (admin).
- Fichas dos policiais com foto protegida, abas, arquivar/restaurar e exclusão confirmada.
- Catálogo de cursos, turmas, inscrição em lote, lançamento rápido, conclusão e validade (reciclagem).
- Cursos de interesse (PMBA e outras instituições) ranqueados na ficha, com catálogo e demanda por curso.
- Ficha com até 3 contatos de emergência, nivelamento na CIPE (mês/ano) e cursos já realizados.
- Cadastro público da ficha por link (admin controla) com fila de pré-cadastros para revisão.
- Avaliação física pela ficha e em lote, com validade e índices configuráveis pelo admin.
- Painel com indicadores do efetivo ativo, com links para as listas filtradas.
- Auditoria gravada em todas as mutações (ainda sem tela de consulta).

**Falta implementar:**

| Item | Fase | Depende de |
|---|---|---|
| Importação do efetivo por CSV (`/importar`, admin), conforme 6.1b | 1b | planilha real do efetivo para ajustar as colunas |
| Exportações CSV (policiais filtrados, participantes da turma, cursos por policial) | 4 | — |
| Ficha individual para impressão/PDF e lista de presença da turma | 4 | — |
| Tela de auditoria (`/auditoria`, admin), filtrável por policial, usuário e período | 4 | — |
| PWA (instalar no celular) | 5 | — |
| Acesso do próprio policial à ficha | 5 | decisão da coordenação (hoje fora de escopo) |
| Tela de uso do armazenamento (portar do sistema de viaturas) | opcional | só se o uso do Atlas crescer |

**Pendências técnicas e de operação:**
- **Atualizar Next.js:** o `next@14.2.35` tem vulnerabilidade crítica apontada pelo `npm audit`. A
  correção exige Next 15+ e React 19 (mudam `params`/`searchParams` assíncronos e `useActionState`).
  Fazer junto com a liberação do Tailwind acima de `4.3.3` (ver `AGENTS.md`).
- **Testes automatizados:** não há. A verificação hoje é lint, typecheck, build e teste manual.
- **Deploy:** publicar na Vercel com as variáveis da seção 14 e liberar o acesso no Atlas.
- **Repositório remoto:** o git é local; configurar o remoto antes do deploy.
- **LGPD:** confirmar a base legal com o encarregado de dados da PMBA (seção 11).
- **Backups:** conferir se estão habilitados no Atlas.
- **Escala:** as listas carregam até 1.000 fichas e filtram TAF e reciclagem na aplicação. Basta para
  o efetivo atual; com muito mais registros, mover esses filtros para o banco e paginar.

### Fases

| Fase | Entrega | Principais arquivos |
|---|---|---|
| **0 ✅** | Base: login, layout, identidade visual, usuários | esta pasta |
| **1 ✅** | Fichas dos policiais: CRUD, foto, abas, arquivar/excluir, `/api/arquivos`, índices, auditoria | `actions/policial-actions.ts`, `lib/gridfs.ts`, `lib/audit.ts`, `app/(app)/policiais/**`, `components/app/policiais/**` |
| **1b** | Importação do efetivo por CSV (quando a planilha estiver disponível) | `actions/importacao-actions.ts`, `app/(app)/importar/**` |
| **2 ✅** | Cursos, turmas, participações em lote, cursos na ficha | `actions/curso-actions.ts`, `actions/turma-actions.ts`, `lib/validade.ts`, `app/(app)/cursos/**`, `components/app/cursos/**` |
| **3 ✅** | Configuração do TAF, avaliação física (individual e em lote) e indicadores do painel | `actions/config-actions.ts`, `actions/avaliacao-actions.ts`, `actions/painel-actions.ts`, `lib/reciclagem.ts`, `app/(app)/avaliacoes`, `app/(app)/configuracoes` |
| **4** | Relatórios CSV, impressão de ficha/lista de presença, tela de auditoria | `app/(app)/relatorios`, `app/api/relatorios`, `app/(app)/auditoria` |
| **5** | PWA, acesso do próprio policial à ficha (se decidido), melhorias | — |

**Para cada fase:**
1. Esquemas Zod em `lib/validation.ts`.
2. Actions com `requireActiveUser`/`requireActiveAdmin`.
3. Telas mobile-first.
4. Atualizar `docs/`.
5. Verificar com `npm run lint`, `npm run typecheck` e `npm run build`.

---

## 14. Configuração e deploy

1. `npm install`
2. Copiar `.env.example` para `.env.local` e preencher:
   - `MONGODB_URI`: a mesma do sistema de viaturas, se for o mesmo cluster;
   - `MONGODB_DB=cipe_instrucao`;
   - `JWT_SECRET`: **diferente** do sistema de viaturas;
   - `SEED_ADMIN_*`: seus dados (matrícula, nome, patente, e-mail).
3. `npm run db:seed` para criar o admin e `npm run db:indexes` para os índices. Depois, acessar
   `/login` e definir a senha. Após inserir a carga do efetivo, rodar `npm run db:carga`.
4. `npm run dev` (ou `npm run dev:network` para testar no celular pela rede local).
5. **Deploy:** Vercel + Atlas, como o sistema de viaturas. Configurar as mesmas variáveis no projeto
   da Vercel e liberar o IP/acesso no Atlas.

---

## 15. Decisões registradas

Respostas às questões levantadas antes da fase 1 (20/11/2026):

| Tema | Decisão | Onde está refletido |
|---|---|---|
| Campos da ficha | A lista da seção 5.2 está completa; nada a acrescentar | 5.2 |
| TAF | Validade padrão de 12 meses **ajustável**; índices avaliados também **ajustáveis** | 5.3, 5.9, 6.3, regra 3 |
| Certificados | Registrar **só o número de registro**; PDFs não são armazenados | 5.2, 5.6, 5.8, 12 |
| Planilhas | O efetivo será importado por planilha mais tarde; cursos e instruções serão lançados manualmente | 6.1b, fase 1b |
| Pelotões/equipes | Texto livre | 5.2 |
| Cursos de interesse (24/11/2026) | Catálogo próprio mantido por admin e usuários (nome, sigla, instituição); ranking sem limite; demanda por curso em `/cursos/interesse` | 5.2, 5.4b, 6.2b |
| Ajustes na ficha (25/11/2026) | Até 3 contatos de emergência; mês/ano de nivelamento na CIPE; "Cursos já realizados" antes dos cursos de interesse; áreas de interesse e de instrutoria removidas (campos apagados ao salvar a ficha) | 5.2, 6.1 |
| Ficha: cursos e foto (25/11/2026) | Orientação da foto (fardado com uniforme C4, sem cobertura e sem colete); cursos já realizados escolhidos do catálogo de cursos de interesse ou digitados; no link público o policial sugere cursos de interesse fora do catálogo, validados na aprovação do pré-cadastro | 5.2, 5.8b, 6.1c |
| Cadastro público (25/11/2026) | Link com código gerido pelo admin; envio vira **pré-cadastro** revisado antes de virar ficha; o policial preenche todas as seções; matrícula existente é recusada com aviso | 6.1c, 5.8b, 11 |
| Carga do efetivo (01/12/2026) | Efetivo inserido com matrícula, nome e patente (`cadastroPendente`, situação ativo); no link público o policial informa a matrícula, nome e patente vêm preenchidos (editáveis) e o envio completa a mesma ficha na aprovação; matrícula fora da carga é recusada | 5.2, 5.8b, 5.8c, 6.1c, 11 |
| Atualização pelo link público (18/12/2026) | Policial com ficha completa envia atualização pelo mesmo link; dados gravados não são exibidos, só o que mudou é preenchido; entra na revisão de pré-cadastros com o selo "Atualização" | 5.8b, 6.1c, 11 |
| Policiais como usuários | Fora do escopo inicial; pode ser adicionado depois (matrícula compatível com `users`) | 1, 5.2, fase 5 |

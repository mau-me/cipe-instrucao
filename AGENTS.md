# AGENTS.md

## Projeto

App web **mobile-first** (Next.js 14 App Router) da Coordenação de Instrução da CIPE Polo
Industrial (PMBA): fichas individuais dos policiais e controle de cursos, turmas e participações.
A especificação completa (dados, regras, telas, fases) está em `docs/ESPECIFICACAO.md`; ela é a
referência para qualquer funcionalidade nova.

## Comandos

- `npm run dev` (`dev:network` expõe em `0.0.0.0`) / `npm run build` / `npm start` / `npm run lint`
- `npm run typecheck` (`tsc --noEmit`). **Não há testes.** Verificação: lint → typecheck → build.
- `npm run db:seed` cria o admin (`SEED_ADMIN_*` no `.env.local`); `npm run db:indexes` garante os índices; `npm run db:carga` normaliza a carga do efetivo.
- Build com `next dev` rodando quebra os dois (compartilham `.next`). Pare o dev antes do build.

## Config/ambiente

- `.env.local` obrigatório (modelo em `.env.example`): `MONGODB_URI` e `JWT_SECRET` são exigidos no
  import (`lib/mongodb.ts`, `lib/jwt.ts`, `middleware.ts`). `MONGODB_DB` (padrão `cipe_instrucao`).
- Mesmo cluster Atlas do sistema de viaturas, **banco separado**. Limite de 512 MB compartilhado.
- Path alias `@/*` → raiz.

## Autenticação e papéis

- Login por matrícula + senha (bcrypt), sessão JWT (`jose`) no cookie `cipe_instrucao_session`.
- Papéis (`lib/roles.ts`): `admin` (gerencia usuários e vê auditoria) e `user` (todo o resto).
  Use `isAdmin()`. `requireAuth()`/`requireAdmin()` em `lib/jwt.ts` validam no servidor.
- Rotas só de admin: `ADMIN_PATHS` em `middleware.ts` + guarda no layout da rota. Actions só de admin:
  `requireActiveAdmin()` (`lib/auth.ts`).
- Páginas logadas ficam em `app/(app)/`; o layout do grupo busca o usuário (`lib/session-user.ts`) e é
  `force-dynamic` (todas dependem da sessão; sem isso o build tenta pré-renderizar e loga erros).
- Server Actions de domínio usam `requireActiveUser()` (`lib/auth.ts`): JWT + usuário ativo no banco.
- **Exceção pública:** `/cadastro/[codigo]` (liberada no `middleware.ts`) e as únicas actions sem sessão
  (`actions/pre-cadastro-actions.ts`): `consultarMatriculaCadastroAction` (devolve só nome, nome de
  guerra e patente de ficha não arquivada, limite por IP em `consultas_cadastro`) e
  `enviarPreCadastroAction` (link ativo/código em `lib/cadastro-publico.ts`, isca, aceite, limite por IP
  e teto de pendentes). Grava só em `pre_cadastros`; `aprovarPreCadastroAction` completa a ficha da carga
  (`gravarFichaRevisada`).
- **Atualização pelo link público:** ficha já completa gera pré-cadastro com `tipo: 'atualizacao'`. Os
  dados gravados nunca vão para o formulário público; `dados` guarda só o que foi preenchido
  (`atualizacaoCadastroSchema`) e `lib/atualizacao-cadastro.ts` mescla com a ficha na revisão.
- **Carga do efetivo:** fichas inseridas direto no banco (matrícula, nome, patente) são normalizadas por
  `npm run db:carga` e ficam com `cadastroPendente: true`; podem não ter `nomeGuerra` (use `nomeExibicao`
  de `lib/format.ts` para exibir). Lógica comum da ficha em
  `lib/policial-ficha.ts` (sem `'use server'`, para não virar endpoint).

## Armadilhas da stack

- **React 18 (canary do Next 14)**: não existe `useActionState`; `useFormState`/`useFormStatus`
  existem (usados no login). Formulários longos: `useTransition` + chamada direta da Server Action.
- **shadcn base-nova** sobre `@base-ui/react`: `<Button render={...}>` (não `asChild`), RadioGroup
  `value`/`onValueChange`, Dialog/AlertDialog/Popover `open`/`onOpenChange`.
- **Refs (React 18)**: componente de `components/ui` usado como `render` de outro componente Base UI
  precisa de `React.forwardRef` (o `Button` já tem). Sem isso o popup abre e fecha sozinho.
- Painéis de conteúdo livre: `Popover`, não `DropdownMenu`.
- **Tailwind v4** CSS-first: tokens em `app/globals.css` (`@theme inline`). Não há `tailwind.config`.
- **Tailwind travado em `4.3.3`** (sem `^`): a partir da 4.3.5, `@tailwindcss/node` traz `magic-string`
  1.x (só ESM) para a raiz do `node_modules` e o `next/font` do Next 14 quebra no build com
  `ERR_REQUIRE_ESM`. Só atualizar junto com o Next.
- **mongodb v7**: no GridFS o `contentType` vai em `metadata`.
- **zod v4**: `z.record` exige 2 argumentos.
- O GridFS guarda **só a foto do policial**, que **não pode ser pública**: servir por route handler com
  sessão. Certificados são registrados apenas pelo número (sem PDF).
- O TAF é configurável (`configuracoes`, `_id: 'taf'`): validade e índices não ficam fixos no código.
  Padrão em `TAF_CONFIG_PADRAO` (`lib/domain.ts`); a `chave` de um índice nunca muda.

## Identidade visual

- Tokens: `primary` verde-noite `#15281E`, `brand` couro `#7A4524`, `warning` sol `#B05515`
  (alertas como TAF vencido), `destructive` só para excluir/erros.
- Barlow (texto) + Barlow Semi Condensed (títulos, números, `.prefixo` para o nome de guerra).
- Fundo `.marpat-fundo` (farda das CIPEs) com véu `--marpat-veu`; superfícies sólidas.
- Alvos de toque de 44 px; campos com texto de 16 px.

## Convenções

- App e docs em **pt-BR**. Código **sem comentários**.
- Tipos e opções do domínio em `lib/domain.ts`; esquemas Zod em `lib/validation.ts`; datas de
  formulário (`yyyy-mm-dd`) viram `Date` às 12:00 UTC (evita trocar o dia no fuso da Bahia).
- Componentes por domínio em `components/app/<dominio>/` (`policiais/`, `cursos/`). Selects com rótulo:
  `FieldSelect` (o `Select` do Base UI só mostra o rótulo com `items`). Campos e seções de formulário:
  `FormField`/`FormSection` (`components/app/FormField.tsx`).
- Server Actions recebem o payload do formulário como `unknown` e validam com Zod no servidor; o
  cliente valida com o mesmo esquema antes, para mostrar erro por campo. Helpers em `lib/serialize.ts`.
- Validade de capacitação: `lib/validade.ts` (`validoAte = dataConclusao + reciclagemMeses`, "vencendo"
  abaixo de 60 dias). Mudar `reciclagemMeses` de um curso recalcula as participações concluídas.
  Situação de reciclagem por policial/curso: `lib/reciclagem.ts` (lista de policiais e painel).
- Cursos: `cursos` são os ministrados pela CIPE (turmas/participações); `cursos_interesse` é o catálogo
  de cursos que o policial quer fazer (PMBA e outras instituições), referenciado e **ordenado** em
  `policiais.cursosInteresse` (índice 0 = maior prioridade); `cursosExternos` são cursos já concluídos
  fora ("Cursos já realizados" na ficha).
- Ficha: `contatosEmergencia` é lista (até `MAX_CONTATOS_EMERGENCIA`); o legado `contatoEmergencia`
  é lido como lista e, junto com `interesses`/`instrutorAreas`, apagado ao salvar (`CAMPOS_LEGADOS`).
- Seleção de vários policiais (turmas, TAF em lote): `components/app/policiais/SeletorPoliciais.tsx`.
- Avaliação física: toda mutação chama `recalcularUltimaAvaliacao()` para manter
  `policiais.ultimaAvaliacaoFisica` em dia.
- `PolicialForm` tem `variante` `publico` (envio sem login) e `aprovacao` (revisão de pré-cadastro).
  Com variante, valida com `preCadastroSchema`: `cursosSugeridos` (cursos fora do catálogo, referenciados
  como `sugerido:<id>` em `cursosInteresse`) só existem no pré-cadastro e viram `cursos_interesse` na
  aprovação (`criarCursosSugeridos` em `lib/policial-ficha.ts`). Fichas oficiais só têm ids do catálogo.
- Toda mutação: sessão → Zod → grava (`createdBy/updatedBy`) → `audit_logs` → `revalidatePath`.
- Ao criar ou alterar funcionalidade, atualizar `docs/ESPECIFICACAO.md` (status e fases).
- Imagens com `<img>` (`images.unoptimized: true`).
- Commits em pt-BR, Conventional Commits.

# Instrução CIPE

Sistema da Coordenação de Instrução da CIPE Polo Industrial (PMBA) para manter as fichas
individuais dos policiais e controlar os cursos e instruções ministrados pela unidade.

A especificação completa está em [`docs/ESPECIFICACAO.md`](docs/ESPECIFICACAO.md).

## O que já funciona (fases 0 a 3)

- Login por matrícula com primeiro acesso, senha e pedido de redefinição
- Layout responsivo (menu lateral no desktop, barra inferior no celular), tema claro/escuro
- Identidade visual do sistema de viaturas (verde-noite, couro, fundo marpat, Barlow)
- Gestão de usuários (somente admin)
- Fichas dos policiais: lista com busca e filtros, cadastro/edição com foto, ficha com abas,
  arquivar/restaurar e excluir
- Cursos e instruções: catálogo, turmas, inscrição em lote, lançamento rápido de status, frequência,
  nota e certificado, conclusão da turma e validade (reciclagem) de cada capacitação
- Cursos da CIPE na ficha do policial, filtro por curso concluído e alerta de reciclagem vencida
- Avaliação física: lançamento pela ficha, histórico e aplicação do TAF em lote
- Configurações do TAF (admin): validade e índices avaliados
- Painel com indicadores: efetivo, TAF vencido/sem registro, reciclagens, turmas e cobertura por área

## O que falta

- Importação do efetivo por CSV (fase 1b, aguarda a planilha real)
- Relatórios CSV, impressão da ficha e da lista de presença, tela de auditoria (fase 4)
- PWA e, se decidido, acesso do próprio policial à ficha (fase 5)
- Pendências técnicas: atualizar Next.js (vulnerabilidade no 14.2.35), deploy, repositório remoto,
  testes automatizados

Detalhes na seção 13 da [especificação](docs/ESPECIFICACAO.md#13-plano-de-implementação).

## Como rodar

```bash
npm install
cp .env.example .env.local   # preencha MONGODB_URI, JWT_SECRET e SEED_ADMIN_*
npm run db:seed              # cria o admin no banco cipe_instrucao
npm run db:indexes           # cria os índices das coleções
npm run dev                  # http://localhost:3000
```

Acesse `/login` com a matrícula do admin e defina a senha no primeiro acesso.

## Comandos

| Comando | Descrição |
|---|---|
| `npm run dev` | desenvolvimento |
| `npm run dev:network` | desenvolvimento acessível pela rede local (teste no celular) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript sem gerar arquivos |
| `npm run build` / `npm start` | build e servidor de produção |
| `npm run db:seed` | cria o admin inicial |
| `npm run db:indexes` | cria/garante os índices (idempotente) |

Fale sempre em português do Brasil e escreva a documentação em pt-BR.

O que é o produto: [`docs/PRODUTO.md`](docs/PRODUTO.md). Vocabulário: [`GLOSSARY.md`](GLOSSARY.md). Visual: [`DESIGN.md`](DESIGN.md).

## Como rodar

- Pacotes com pnpm: `pnpm install`.
- Central: `pnpm --filter @central/app dev` (http://localhost:5180). Detalhes em [`apps/central/README.md`](apps/central/README.md).
- App atual (legado em `src/`): `pnpm dev` (http://localhost:5173).
- Banco: migrations em `supabase/migrations/`, Edge Functions em `supabase/functions/`.

## Congelamento do legado Sal (`src/`)

O app legado em `src/` está congelado para novas funcionalidades até a virada da Central Máxima (ADR-0012 em [`docs/adr/0012-congelamento-legado-sal.md`](docs/adr/0012-congelamento-legado-sal.md)). Só são permitidos bugs críticos de operação e correções de segurança/RLS, classificados como risco alto e com aprovação explícita do dono. Não apague `src/` antes da validação pós-virada das 15 fazendas.

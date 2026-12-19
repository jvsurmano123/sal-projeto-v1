Fale sempre em português do Brasil e escreva a documentação em pt-BR.

O que é o produto: [`docs/PRODUTO.md`](docs/PRODUTO.md). Vocabulário: [`GLOSSARY.md`](GLOSSARY.md). Visual: [`DESIGN.md`](DESIGN.md).

## Como rodar

- Pacotes com pnpm: `pnpm install`.
- Central: `pnpm --filter @central/app dev` (http://localhost:5180). Detalhes em [`apps/central/README.md`](apps/central/README.md).
- App atual (legado em `src/`): `pnpm dev` (http://localhost:5173).
- Banco: migrations em `supabase/migrations/`, Edge Functions em `supabase/functions/`.

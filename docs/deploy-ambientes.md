# Ambientes e variáveis (Supabase + Vercel)

O app lê duas variáveis na hora do build: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
Elas **não ficam mais no repositório** (o arquivo `.env` saiu do git). Cada ambiente tem as suas.

## Para quem desenvolve

1. Copie o modelo: `cp .env.example .env.local`.
2. Preencha com um projeto Supabase de **teste** (painel do Supabase > Project Settings > API).
   Rodar contra o projeto de produção grava dados de teste no banco real.
3. `pnpm install --frozen-lockfile` e `pnpm dev`.
4. Em Ajustes > Perfil o app mostra "Conectado a: <projeto>.supabase.co". Confira antes de testar.

O `pnpm run build` roda antes `scripts/verificar-env.mjs`: se faltar variável, se a URL não for
`https://<projeto>.supabase.co` (ou `localhost`), ou se a chave for de serviço (`service_role`/`sb_secret_`),
o build falha com a explicação. Os testes (`pnpm test:run`) usam valores fictícios e não dependem de `.env`.

## Para o dono: passo obrigatório na Vercel (ANTES de unir o PR do #10)

O deploy de produção lia as variáveis do `.env` do repositório. Sem ele, a Vercel precisa tê-las no painel.

1. Vercel > projeto **rotasmaxima** > Settings > Environment Variables.
2. Cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` para **Production** (use os valores de produção
   do painel do Supabase: Project Settings > API; a chave é a **anon/publishable**, nunca a `service_role`).
3. Para **Preview** e **Development**, o ideal é um projeto Supabase de teste (staging), para que revisar um
   PR não mexa no banco real. Enquanto não houver staging, é possível repetir os valores de produção, sabendo
   que os previews usarão o banco real.
4. Só então una o PR. Se esquecer o passo 2, o build falha na Vercel ("configuração do Supabase inválida"),
   o deploy não é publicado e **a versão atual continua no ar**. Cadastre as variáveis e use "Redeploy".

## Observações

- A chave anon é pública por desenho (a proteção do banco é o RLS) e continua no histórico antigo do git.
  Trocar a chave não é obrigatório; se o repositório virar público, vale rotacionar.
- CI: o modelo está em `docs/ci/ci.yml` (usa valores fictícios; passa pela verificação do build). Para ligar,
  mova para `.github/workflows/ci.yml`; isso exige token com escopo `workflow` ou a interface do GitHub.

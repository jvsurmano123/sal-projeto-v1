# apps/central (`@central/app`)

O PWA da Central Máxima (React + Vite, D-703), num app novo e separado do legado em `src/` (manual, seção 18, ponto 6). Aqui ficam as telas por funcionalidade (`src/funcionalidades/`), a composição que liga os adaptadores às portas (`src/app/composicao.ts`) e os adaptadores de plataforma (`src/plataforma/`).

Hoje o app é só o esqueleto (#210): rotas, flags, composição, provedor de casos de uso e service worker. Nenhuma tela de produto ainda; cada tela entra atrás da flag do seu bloco (ENG-017).

## Como rodar

| Comando (da raiz)                     | O que faz                                            | Endereço              |
| ------------------------------------- | ---------------------------------------------------- | --------------------- |
| `pnpm --filter @central/app dev`      | Servidor de desenvolvimento                          | http://localhost:5180 |
| `pnpm --filter @central/app build`    | Build de produção com o service worker (`dist/`)     | —                     |
| `pnpm --filter @central/app preview`  | Serve o build, com o service worker ativo            | http://localhost:5181 |
| `pnpm --filter @central/app test`     | Testes de componente e de estrutura (Vitest)         | —                     |
| `pnpm --filter @central/app test:e2e` | E2E (Playwright): endereço separado e abrir sem rede | —                     |

O app atual continua em http://localhost:5173 (`pnpm dev`). As portas da Central são fixas (`strictPort`): se estiverem ocupadas, o Vite para em vez de trocar de porta.

## Flags por bloco (D-732)

Lidas **só** em `src/app/flags.ts`. Todas começam desligadas; uma flag liga apenas com o valor exato `ligada`.

| Variável                | Bloco           | Padrão    | O que liga    |
| ----------------------- | --------------- | --------- | ------------- |
| `VITE_FLAG_BLOCO_CAMPO` | Bloco 2 · Campo | desligada | Rota `/campo` |

Para ligar no dev: `VITE_FLAG_BLOCO_CAMPO=ligada pnpm --filter @central/app dev`, ou um `apps/central/.env.local` (não versionado).

## PWA

O `vite-plugin-pwa` gera o service worker no build (`generateSW`) e o registra sozinho (`injectRegister: 'script-defer'`). Ele guarda o app inteiro (`**/*.{js,css,html}`) e responde qualquer rota com o `index.html`, por isso o app abre sem rede depois da primeira visita. Em `dev` o service worker fica desligado; use `build` + `preview` para testar.

## Decisões

D-700, D-703, D-732 · ADR 0005, ADR 0010 (seções 1 e 4) · ENG-010, ENG-012, ENG-013, ENG-017, ENG-210, ENG-214. Telas: nenhuma ainda.

## O que pode e o que não pode importar

- Pode: `@central/dominio`, `@central/aplicacao`, `@central/contratos` e `@central/ui`, sempre pelo `index.ts` de cada pacote.
- Não pode: o legado `src/` (e o legado não importa a Central), nem um caminho interno de outro pacote ou de outra funcionalidade.
- Dentro de `src/`, só as pastas `app/`, `funcionalidades/` e `plataforma/` (ENG-013).
- Supabase e banco local só em `src/plataforma/`; adaptadores ligados só em `src/app/composicao.ts`, o único arquivo de `app/` que importa `plataforma/` (regra `so-composicao-liga-adaptadores` do dependency-cruiser).
- As telas recebem os casos de uso por `useCasosDeUso()` (`src/app/ProvedorDeCasosDeUso.tsx`).

## Testes

- Vitest (`src/**/*.test.{ts,tsx}` e `vite.config.test.ts`): flags, rotas atrás de flag, provedor de casos de uso, pastas permitidas, quem importa `plataforma/`, portas e opções do PWA.
- Playwright (`tests/`): o dev abre em endereço próprio e o build abre sem rede depois da primeira visita.
- A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum ainda. Meta de cobertura quando houver código: 70% das linhas novas (manual, seção 18, ponto 9).

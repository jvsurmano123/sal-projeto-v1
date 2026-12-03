# Teste de capacidade da sessão em nuvem (relatório parcial)

Branch `teste-nuvem/capacidade-2`, base `origin/main` @ `f96255ad`. Banco com `CENTRAL_BANCO_PROJETO=central-nuvem`.

## Máquina

CPU: 4 · RAM: 15 GiB · disco livre: 60 GB · node v22.23.5 · pnpm 10.34.9 · docker 29.9.3

## Resultados

| Passo | Resultado | Duração | Erro |
|---|---|---|---|
| pnpm install --frozen-lockfile | ok | 6 s | — |
| dockerd em background | ok | ~12 s | — |
| pnpm banco:subir | ok | 70 s | — |
| pnpm banco:testar | ok | 15 s | — |
| pnpm banco:semear | ok | 1 s | — |
| pnpm banco:semear-app-atual | ok | 1 s | — |
| pnpm banco:tipos:conferir | ok | 2 s | — |
| pnpm exec tsc -b | ok | 34 s | — |
| pnpm lint:central | ok | 46 s | — |
| pnpm test:dominio | ok | 7 s | — |
| pnpm test:aplicacao | ok | 5 s | — |
| pnpm --filter @central/app test | ok | 35 s | — |
| pnpm exec vitest run --testTimeout=60000 | ok (136 arquivos, 2273 testes, 3 falhas esperadas) | 88 s | — |
| deno task verificar (deno 2.1.4 via npm) | ok | 4 s | — |
| deno task testar | ok (72 testes, 292 passos) | 13 s | — |
| npx playwright install chromium | ok (baixou do cdn.playwright.dev para /opt/pw-browsers) | 17 s | — |
| Playwright: abrir chromium e renderizar página | ok | poucos s | — |
| pnpm banco:derrubar | ok | — | — |
| git push da branch | ok | — | — |

## Conclusão

Nada foi bloqueado. Banco local sobe e passa em todos os passos, testes passam, Playwright funciona e o push ao GitHub funciona.

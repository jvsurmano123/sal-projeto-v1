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

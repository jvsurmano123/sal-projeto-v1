# apps/central (`@central/app`)

O PWA da Central Máxima (React + Vite, D-703), num app novo e separado do legado em `src/` (manual, seção 18, ponto 6). Aqui ficam as telas por funcionalidade (`src/funcionalidades/`), a composição que liga os adaptadores às portas (`src/app/composicao.ts`) e os adaptadores de plataforma (`src/plataforma/`).

O app tem o esqueleto (#210: rotas, flags, composição, provedor de casos de uso e service worker), a funcionalidade `acesso` (#345, #346): entrar com e-mail e senha (T-002), segunda confirmação (T-004) e os estados de acesso (T-009), e, atrás da flag do Núcleo, a `casca` do PC (S-01) com a `carteira` e a página da fazenda (#348), e a aba Lotação (`lotacao`, T-232, #350). Toda rota, menos `/entrar`, passa pelo `PortaoDeAcesso`. As telas dos blocos seguintes entram atrás da flag do seu bloco (ENG-017).
O app tem o esqueleto (#210: rotas, flags, composição, provedor de casos de uso e service worker), a funcionalidade `acesso` (#345, #346): entrar com e-mail e senha (T-002), segunda confirmação (T-004) e os estados de acesso (T-009), e, atrás da flag do Núcleo, a `casca` do PC (S-01) com a `carteira` e a página da fazenda (#348) e, na aba PAN, a grade do PAN com cabeças, kg, sacos, custo e publicar (T-220, T-291, #352), a lista por categoria no celular (D-843), exportar (D-210), histórico de versões (T-294), o que mudou no publicar, o caminho da entrega em `pan/entrega` (T-293, o PDF vem na #355) e a prévia do uso atual no primeiro PAN (P-02). Enquanto a leitura real (#341) e as Edge Functions (#343) não existem, o PAN usa os adaptadores em memória da Fazenda Exemplo (`@central/aplicacao/testes`); a troca é a linha `pan:` (e `vinculos:`) em `src/app/composicao.ts`. Toda rota, menos `/entrar`, passa pelo `PortaoDeAcesso`. As telas dos blocos seguintes entram atrás da flag do seu bloco (ENG-017).
O app tem o esqueleto (#210: rotas, flags, composição, provedor de casos de uso e service worker), a funcionalidade `acesso` (#345, #346): entrar com e-mail e senha (T-002), segunda confirmação (T-004) e os estados de acesso (T-009), e, atrás da flag do Núcleo, a `casca` do PC (S-01) com a `carteira` e a página da fazenda (#348) e a `revisao-da-importacao` (T-285, #354). Toda rota, menos `/entrar`, passa pelo `PortaoDeAcesso`. As telas dos blocos seguintes entram atrás da flag do seu bloco (ENG-017).
O app tem o esqueleto (#210: rotas, flags, composição, provedor de casos de uso e service worker), a funcionalidade `acesso` (#345, #346): entrar com e-mail e senha (T-002), segunda confirmação (T-004) e os estados de acesso (T-009), e, atrás da flag do Núcleo, a `casca` do PC (S-01) com a `carteira` e a página da fazenda (#348), a aba Lotação (`lotacao`, T-232, #350) e a aba Planejamento forrageiro (`planejamento`, T-234, #351). Toda rota, menos `/entrar`, passa pelo `PortaoDeAcesso`. As telas dos blocos seguintes entram atrás da flag do seu bloco (ENG-017).
O app tem o esqueleto (#210: rotas, flags, composição, provedor de casos de uso e service worker), a funcionalidade `acesso` (#345, #346): entrar com e-mail e senha (T-002), segunda confirmação (T-004) e os estados de acesso (T-009), e, atrás da flag do Núcleo, a `casca` do PC (S-01) com a `carteira` e a página da fazenda (#348), e a `entrega` (T-293, issue 355): prévia, entrega e download do PDF de uma versão publicada em `/fazendas/:id/<lotacao|planejamento-forrageiro|pan>/entregar/:versao` (`?ano=` no planejamento forrageiro e no PAN), ligada à Edge Function `entregar-documento` e ao bucket privado `entrega`. O resumo da capa vem da Fazenda Exemplo em memória (`plataforma/memoria/`) até a leitura real entrar. Toda rota, menos `/entrar`, passa pelo `PortaoDeAcesso`. As telas dos blocos seguintes entram atrás da flag do seu bloco (ENG-017).

## Como rodar

| Comando (da raiz)                            | O que faz                                                                                     | Endereço              |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------------- |
| `pnpm --filter @central/app dev`             | Servidor de desenvolvimento                                                                   | http://localhost:5180 |
| `pnpm --filter @central/app build`           | Build de produção com o service worker (`dist/`)                                              | —                     |
| `pnpm --filter @central/app preview`         | Serve o build, com o service worker ativo                                                     | http://localhost:5181 |
| `pnpm --filter @central/app test`            | Testes de componente e de estrutura (Vitest)                                                  | —                     |
| `pnpm --filter @central/app test:e2e`        | E2E (Playwright): endereço separado e abrir sem rede                                          | —                     |
| `pnpm --filter @central/app test:e2e:acesso` | E2E de acesso contra o Supabase local semeado (precisa de `API_URL` e `ANON_KEY`, ver abaixo) | —                     |
| `pnpm --filter @central/app test:e2e:nucleo` | E2E da casca do PC do Núcleo (flag ligada) contra o Supabase local semeado                    | —                     |
| `pnpm --filter @central/app test:integracao` | Leitura do núcleo com o RLS do usuário no Supabase local semeado (mesmas variáveis)           | —                     |
| `pnpm --filter @central/app test:fumaca`     | Fumaça contra a URL informada: entra com 2FA, abre a carteira e uma fazenda (`FUMACA_*`)      | —                     |

O app atual continua em http://localhost:5173 (`pnpm dev`). As portas da Central são fixas (`strictPort`): se estiverem ocupadas, o Vite para em vez de trocar de porta.

## Variáveis de ambiente

Lidas **só** em `src/app/ambiente.ts`, com as regras Zod de `@central/contratos` (as mesmas do `scripts/verificar-env.mjs` do app atual, conferidas por um teste de paridade). A validação roda em dois pontos (D-731, ENG-170):

- **na partida do Vite** (`dev`, `build` e `preview`), pelo plugin `central:validar-ambiente` do `vite.config.ts`: o servidor não sobe e o build não gera nada;
- **na partida do app** (`src/main.tsx`), como segunda barreira.

A mensagem lista todas as variáveis com problema, sempre pelo nome, nunca pelo valor. O modelo é o `apps/central/.env.example` (copie para `apps/central/.env.local`, que não vai para o git).

| Variável                     | Obrigatória | Regra                                                                                        |
| ---------------------------- | ----------- | -------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`          | sim         | `https://<projeto>.supabase.co`, ou `localhost`/`127.0.0.1` (de teste no desenvolvimento)    |
| `VITE_SUPABASE_ANON_KEY`     | sim         | Chave pública (anon/publishable). `sb_secret_…` ou JWT `service_role` fazem o build parar    |
| `VITE_ENDERECO_DO_APP_ATUAL` | sim         | Link do app atual, mostrado a quem não é da equipe Máxima (T-009). `https://`, salvo local   |
| `VITE_FLAG_BLOCO_CAMPO`      | não         | Flag do Bloco 2 (ver abaixo); só `ligada` liga                                               |
| `VITE_FLAG_NUCLEO`           | não         | Flag do Núcleo (casca do PC, #348); só `ligada` liga                                         |
| `VITE_SENTRY_DSN`            | não         | DSN do Sentry; vazio desliga o rastreio (adaptador nulo, nada é enviado)                     |
| `VITE_AMBIENTE`              | não         | `homologacao` ou `producao`; separa os ambientes no Sentry. Sem ela, produção sai `producao` |

Valor de exemplo do `.env.example` (`SEU-…`, `sua-…`) também é recusado. Em produção, as três obrigatórias precisam estar nas variáveis do projeto da Vercel da Central (`docs/deploy-ambientes.md`).

O app lê o schema `central` pela API do Supabase: o projeto precisa ter o `central` na lista de schemas expostos (no Supabase local, o `pnpm banco:testar` já expõe; ver `docs/supabase-local.md`).

Para rodar contra o Supabase local semeado:

```bash
pnpm banco:subir && pnpm banco:testar && pnpm banco:semear
eval "$(pnpm -s banco:status -o env)"
VITE_SUPABASE_URL=$API_URL VITE_SUPABASE_ANON_KEY=$ANON_KEY VITE_ENDERECO_DO_APP_ATUAL=http://localhost:5173/ pnpm --filter @central/app dev
API_URL=$API_URL ANON_KEY=$ANON_KEY pnpm --filter @central/app test:e2e:acesso
API_URL=$API_URL ANON_KEY=$ANON_KEY pnpm --filter @central/app test:e2e:nucleo
API_URL=$API_URL ANON_KEY=$ANON_KEY pnpm --filter @central/app test:integracao
pnpm banco:derrubar
```

## Produção (issue 356)

Projeto próprio na Vercel, com `Root Directory` = `apps/central` e a configuração em `apps/central/vercel.json` (só a `main` publica). As migrations do núcleo vão para produção pelo workflow `Migrations do núcleo em produção`, com aprovação do dono, e o teste de fumaça (`fumaca/`) roda pelo workflow `Fumaça da Central`. Passo a passo, segredos e volta atrás: `docs/deploy-ambientes.md`.

## Flags por bloco (D-732)

Lidas **só** em `src/app/flags.ts`. Todas começam desligadas; uma flag liga apenas com o valor exato `ligada`.

| Variável                | Bloco                    | Padrão    | O que liga                                                                                                                                                                                             |
| ----------------------- | ------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `VITE_FLAG_BLOCO_CAMPO` | Bloco 2 · Campo          | desligada | Rota `/campo`                                                                                                                                                                                          |
| `VITE_FLAG_NUCLEO`      | Núcleo · 15 dias (D-910) | desligada | Casca do PC (S-01): a raiz vai para `/carteira`; página da fazenda em `/fazendas/:id/<aba>` com as abas Pastos, Lotação, Planejamento forrageiro e PAN (D-841); `/padroes` só para a diretoria técnica |

Para ligar no dev: `VITE_FLAG_BLOCO_CAMPO=ligada pnpm --filter @central/app dev`, ou um `apps/central/.env.local` (não versionado).

Com `VITE_FLAG_NUCLEO=ligada`, `leitoresReaisDoNucleo` (em `src/app/composicao.ts`) troca a Fazenda Exemplo em memória pelos leitores do Supabase em `src/plataforma/supabase/` nas portas `LeitorDePastagem`, `LeitorDePadroes`, `LeitorDeRebanho` e `LeitorDeNutricao`. Cada linha do banco vira objeto do domínio só pelas funções `linhas*.ts`, testadas; linha que não converte e erro de rede viram `Resultado` de erro (`falha_no_servidor` ou `sem_conexao`), sem nada no console.

## PWA

O `vite-plugin-pwa` gera o service worker no build (`generateSW`) e o registra sozinho (`injectRegister: 'script-defer'`). Ele guarda o app inteiro (`**/*.{js,css,html}`) e responde qualquer rota com o `index.html`, por isso o app abre sem rede depois da primeira visita. Em `dev` o service worker fica desligado; use `build` + `preview` para testar.

## Decisões

D-700, D-703, D-732, D-832, D-910, D-924 · ADR 0005, ADR 0010 (seções 1 e 4) · ENG-010, ENG-012, ENG-013, ENG-017, ENG-210, ENG-214. Telas: T-002 e T-009 (`src/funcionalidades/acesso/`), S-01 (`src/funcionalidades/casca/`), T-101 e D-841 (`src/funcionalidades/carteira/`), T-232 e T-290 (`src/funcionalidades/lotacao/`), T-230 e T-231 (`src/funcionalidades/pastos/`).
D-700, D-703, D-732, D-832, D-910, D-924 · ADR 0005, ADR 0010 (seções 1 e 4) · ENG-010, ENG-012, ENG-013, ENG-017, ENG-210, ENG-214. Telas: T-002 e T-009 (`src/funcionalidades/acesso/`), S-01 (`src/funcionalidades/casca/`), T-101 e D-841 (`src/funcionalidades/carteira/`), T-220, T-291, T-293 (caminho) e T-294 (`src/funcionalidades/nutricao-pan/`).
D-700, D-703, D-732, D-832, D-910, D-924 · ADR 0005, ADR 0010 (seções 1 e 4) · ENG-010, ENG-012, ENG-013, ENG-017, ENG-210, ENG-214. Telas: T-002 e T-009 (`src/funcionalidades/acesso/`), S-01 (`src/funcionalidades/casca/`), T-101 e D-841 (`src/funcionalidades/carteira/`), T-232 e T-290 (`src/funcionalidades/lotacao/`), T-234 (`src/funcionalidades/planejamento/`).

## O que pode e o que não pode importar

- Pode: `@central/dominio`, `@central/aplicacao`, `@central/contratos` e `@central/ui`, sempre pelo `index.ts` de cada pacote.
- Não pode: o legado `src/` (e o legado não importa a Central), nem um caminho interno de outro pacote ou de outra funcionalidade.
- Dentro de `src/`, só as pastas `app/`, `funcionalidades/` e `plataforma/` (ENG-013).
- Supabase e banco local só em `src/plataforma/`; adaptadores ligados só em `src/app/composicao.ts`, o único arquivo de `app/` que importa `plataforma/` (regra `so-composicao-liga-adaptadores` do dependency-cruiser).
- As telas recebem os casos de uso por `useCasosDeUso()` (`src/app/ProvedorDeCasosDeUso.tsx`).

## Testes

- Vitest (`src/**/*.test.{ts,tsx}` e `vite.config.test.ts`): flags, rotas atrás de flag, provedor de casos de uso, pastas permitidas, quem importa `plataforma/`, portas e opções do PWA.
- Playwright (`tests/`): o dev abre em endereço próprio (na tela de entrar) e o build abre sem rede depois da primeira visita. `tests/acesso/` e `tests/nucleo/` rodam à parte (`test:e2e:acesso` e `test:e2e:nucleo`), no job `central-acesso` do CI, que já sobe o Supabase local. O e2e do Núcleo entra com o gestor do seed, que o e2e de acesso não usa, para não depender do app autenticador ligado por outro teste.
- A estrutura do monorepo é conferida por `pnpm test:run` (`src/__tests__/monorepoCentral.test.ts`).

## Métricas e alertas

Nenhum ainda. Meta de cobertura quando houver código: 70% das linhas novas (manual, seção 18, ponto 9).

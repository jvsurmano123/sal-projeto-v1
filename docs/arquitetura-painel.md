# Arquitetura · Painel Máxima (`painel-maxima-atualizado-kpis`), a ser absorvido pela Central

> Dono: Arquiteto · 23/11/2026 · Origem: issue #120
> Fonte: repo `jvsurmano123/painel-maxima-atualizado-kpis` em `main` (`7310846`). Caminhos relativos a esse repo.
> **O banco do Painel não foi lido**: o projeto Supabase dele (`miscreleiftjmzkmtyyh`, `src/integrations/supabase/client.ts:4`) **não aparece** na conta Supabase do time (que lista só `sal-distribuicao` e `maxima-agro-intel`). O schema abaixo vem só do código.

## O que faz
Painel web de **indicadores por fazenda**, alimentado por lançamentos mensais digitados à mão. Rotas em `src/App.tsx:35-43`:

| Rota | Tela | Conteúdo |
|---|---|---|
| `/` | `src/pages/Index.tsx:51-104` | 3 abas de KPIs: **Pasto** (uso da terra, lotação, UA, mapa de eficiência, aguada, cerca, cocho, gramíneas, infestação), **Confinamento** (GMD, GDC, rendimento, CA/EA, custo da @, lucro/cab), **Reposição** (cabeças, preço médio, @) |
| `/lancamentos` | `src/pages/Lancamentos.tsx:35-53` | CRUD dos lançamentos de pasto, confinamento e reposição |
| `/metas` | `src/pages/Metas.tsx` | Meta × Real (GMD, GDC, custo da @, lucro/cab, abates/ano); metas só de `CONFINAMENTO` (`src/components/GoalForm.tsx:39`) |
| `/plano-de-acao` | `src/pages/ActionPlan.tsx:26-32,97-113` | tarefas com prazo, status e prioridade |
| `/mapeamento` | `src/pages/Mapeamento.tsx:218-252` | importa KMZ/KML → GeoJSON, salva no bucket `maps` |
| `/escala-fechamento` | `src/pages/EscalaFechamento.tsx:15-22` | escala do plano tático (fechamento e abate previsto) |

## Dados (do código)
Tabelas: `profiles`, `farms`, `pasture_data`, `confinement_data`, `replacement_data`, `goals`, `action_plans`, `closing_scale` (e `financial_data` só em código morto). Bucket `maps` com um `{farmId}.json` por fazenda. Sem RPC, sem views, sem migrations e sem RLS versionados (não há pasta `supabase/`). `src/components/FarmSelector.tsx:25-28` lista **todas** as fazendas sem filtro: o isolamento depende de RLS que não conseguimos ver.

## Stack e qualidade
React 18.3, Vite 6, TS 5.5 com **`strict: false`** (`tsconfig.app.json:18,21`, `tsconfig.json:12,17`), Tailwind 3, Recharts 2, react-leaflet 4.2.1 (só aceita React 18), gerado pelo Dyad. **0 testes, sem CI** (sem `.github/`), sem PWA/offline. ~7,5 mil linhas fora de `ui/`. 232 commits, último em 29/01/2026: **parado há 10 meses**.

## Riscos
- URL e chave `anon` fixas no código (`src/integrations/supabase/client.ts:4-5`); não é `service_role`.
- HTML montado com dado do usuário em tooltips/popups do Leaflet (`src/components/PastureDashboard.tsx:173-195`, `src/pages/Mapeamento.tsx:338-341`): risco de XSS.
- Aviso de erro/sucesso que provavelmente não aparece (react-hot-toast chamado, só sonner montado: `src/utils/toast.ts:1`, `src/App.tsx:9,44`). Não rodei o app.

## Funciona? (checado em 23/11/2026)
`pnpm install` ✓ · `tsc` ✓ (mas com strict desligado, então não prova muita coisa) · `vite build` ✓ · `eslint` ✗ **90 erros e 12 avisos** · testes: não há. Não abri o app no navegador; sem acesso ao banco dele, não sei se ainda há uso.

## Sobreposição com o Sal (só a estrutura, sem os dados)
O banco do Sal **já tem** as tabelas com os mesmos campos do Painel, carregadas no pacote offline (`supabase/migrations/0041_pacote_de_campo_estoque.sql:40` no repo do Sal). Porém **as três estão vazias em produção** (`confinement_data`, `replacement_data` e `pasture_assessments` com 0 linhas, contagem de 23/11/2026): os dados do Painel nunca foram migrados.

| Função do Painel | No Sal hoje |
|---|---|
| Lançamento de confinamento | ✓ `confinement_data` (33 colunas, mesmos nomes: `gmd`, `gdc`, `feed_conversion`…), tela `/confinamento` |
| Lançamento de reposição | ✓ `replacement_data`, tela `/reposicao` |
| Avaliação de pasto (`pasture_data`) | ✓ `pasture_assessments` (32 colunas), só no banco local; sem tela própria encontrada |
| Importar KML/KMZ | ✓ `/pastos/importacao` |
| Dashboards de KPI (pasto, confinamento, reposição) | — parcial (`/dashboard`, `/pastagens-analytics`); KPIs de confinamento e reposição não conferidos |
| Metas (Meta × Real) | — |
| Plano de ação | — |
| Escala do plano tático | — |

## O que migrar
- **Reimplementar no padrão da Central, sem copiar o código:** fórmulas dos KPIs (com teste), Meta × Real, plano de ação, escala tática e os filtros por fazenda, período e peso.
- **Dados:** só depois de ter acesso ao projeto `miscreleiftjmzkmtyyh` (ler o schema e as contagens e decidir o que migra).
- **Descartar:** os 49 componentes `ui/`, Dyad, os 3 sistemas de aviso, o cliente com chave fixa, as páginas sem rota (`DataEntry`, `Financeiro` com IA falsa, `Upload`) e o react-leaflet 4.

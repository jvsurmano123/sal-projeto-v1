# Onda 3C · Página do cliente: Visão, Rebanho e Nutrição

Leia primeiro e siga `.orca-specs/briefing-comum.md` (nesta worktree).

**Página do Paper:** crie `05 · Cliente · Visão, Rebanho e Nutrição`. **Seu diário:** `docs/produto/central-maxima/prototipos/onda-3-cliente.md`.

Use a moldura da página do cliente (cabeçalho, seletor de fazenda, abas) da página 02. Desenhe **PC e celular**; os editores (projeção, PAN) também no celular (D-843).

## Telas (inventário, seções 3.3, 3.4 e 11)
- **T-200 PBC** (4 blocos; período livre; detalhamento; notas públicas e privadas; antes × depois; índice de execução; exportar). Mostre a versão do consultor e a do dono (sem visões internas e sem R$ para quem não vê).
- T-201 Linha do tempo da fazenda.
- Rebanho: T-210 lotes; **T-211 detalhe do lote** (composição categoria × sexo × era × raça, cochos, linha do tempo, GMD de período e de ciclo); **T-212 projeção de rebanho** (editor); **T-213 lotes encerrados**; **T-214 cadastro de lotes em massa**; **T-215 históricos** (nascimentos, mortes, transferências, ajustes); **T-216 compras e vendas** (antiga Reposição).
- Nutrição: **T-220 PAN** (grade categoria × mês, validação, resumo de impacto); **T-221 fechamento de consumo** (por categoria abrindo por lote, real × alvo × tolerância, custo, sugestão de fórmula); T-222 fórmulas e versões; T-223 dieta planejada; **T-224 confinamento** (indicadores calculados).
- **Documento versionado** (T-290 a T-294): barra com estado, versão e trava; publicar com resumo de impacto; aprovação do gestor; entregar (prévia do PDF, comentário, link); histórico e visualizações. Mostre aplicado ao PAN.

## Paridade obrigatória
Leia e preserve: `src/features/dashboard/**`, `src/features/herd/**` (HerdPage, LotCard, LotDetailsModal, LotFilters, ArchivedLotsTab, BulkLotForm, históricos), `src/features/supplements/components/SupplementsPage.tsx` e `SupplementForm.tsx`, `src/features/confinement/**`, `src/features/replacement/**`. Diário: tabela "componente atual → prancheta".

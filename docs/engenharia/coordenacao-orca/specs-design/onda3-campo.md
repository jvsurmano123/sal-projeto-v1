# Onda 3A · App do campo

Leia primeiro e siga `.orca-specs/briefing-comum.md` (nesta worktree).

**Página do Paper:** crie `03 · Campo`. **Seu diário:** `docs/produto/central-maxima/prototipos/onda-3-campo.md`.

Use a moldura do campo (grade de módulos e faixa de sincronização) da página 02. Tema **claro** padrão (D-856), alvos ≥ 44 px, uso com uma mão, legível ao sol. Desenhe **celular**; acrescente a versão tablet só na Distribuição.

## Telas (inventário, seções 5 e 11)
- T-500 grade de módulos por perfil (capataz, vaqueiro, suplementador), com o botão "Como fazer" (D-862); T-501 faixa de sincronização (todos os estados); menu ☰ (Pronto para o campo, Pendências, Trocar retiro, Tema, Sair).
- **T-502 Pronto para o campo**, **T-512 Rota do dia**, **T-513 Lançamento retroativo** (âmbar, D-855).
- Distribuição: **T-510 lista de cochos com a instrução** (suplemento e sacos; "sem plano" quando faltar), T-511 lançar.
- T-520 Batida (aviso de fórmula nova); T-530 entrada, T-531 baixa (inclusive confinamento), T-532 contagem de estoque.
- Rebanho: T-540 menu; T-541 nascimento; T-542 morte (causa da lista + "outra", foto); **T-543 transferência** (assistente em etapas; parcial; fundir ou separar; aviso de pasto vedado; aprovação); T-544 pesagem (por linha da composição); T-545 compra/venda/abate (GTA, romaneio com foto); T-546 desmama e mudança de categoria (sugestão por idade).
- Pasto: T-550 avaliação (todos os campos + fotos com localização); T-551 chuva (por pluviômetro); T-552 vedação.
- T-560 sanitário do mês (por lote, baixa parcial); T-570 baixa de trato; T-580 ações.
- **T-590 lançamento por voz** (gravar offline → rascunho → conferir → confirmar); T-591 POP ("li e entendi", só online); T-592 sincronização/pendências (fila, falhas, conflito enviado para revisão, corrigir pendência).

## Paridade obrigatória: leia e preserve
`src/features/field/**` (FieldModePage, FulfillmentForm, LotSelector, RetiroSelector, RouteProgress, RetroactivePanel, CacheStatus, ProntoParaCampo), `src/features/transfers/**` (assistente completo), `src/features/herd/components/BirthFormModal.tsx`, `src/features/mortality/**`, `src/features/supplements/components/FabricacaoPage.tsx` e `EstoquePage.tsx`, `src/features/pendencias/**`, `src/features/pastures/components/PastureEvaluationEntryForm.tsx`. Diário: tabela "componente atual → prancheta".

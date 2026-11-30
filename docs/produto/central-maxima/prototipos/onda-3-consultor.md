# Onda 3B · Rotina do consultor (30/11/2026)

> Diário da onda 3B dos protótipos da Central Máxima. Base: design system aprovado (D-850 a D-858), marca D-859 e cascas da onda 2 (D-860 a D-867).
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `04 · Consultor`.
> **Status: PAUSADO** a pedido do coordenador (30/11/2026): o dono não aprovou a qualidade visual e a direção de arte vai ser refeita antes de continuar. Nada foi apagado.

---

## 1. Pranchetas

| Prancheta (nome no Paper) | Código | Decisões | Situação |
|---|---|---|---|
| T-100 · Meu dia · PC | T-100 | D-185, D-624, D-180, D-190, D-191, D-184, D-311 | **Pronta.** Cabeçalho (data, saudação, resumo), 4 indicadores (visitas hoje, alertas novos, entregas a vencer, ações vencidas), agenda de hoje com "Fazer check-in" e "Continuar implantação", selo "baixada para offline", resto da semana; coluna com alertas novos (crítico/atenção com palavra), entregas a vencer (atrasada/vence), **cliente em risco** (saúde baixa + renovação próxima, atalho para a retrospectiva) e ações vencidas com "Validar" |
| T-101 · Carteira · PC | T-101 | D-155, D-643, D-624, D-181, D-210, D-341 | **Pronta.** Lista densa (alternância Lista/Cartões), Exportar, Novo cliente; busca e filtros (em risco, renovação em 60 dias, visita fora do prazo, área, responsável/secundário); ordenação por saúde; colunas: cliente/fazendas/cabeças, **nota de saúde sem satisfação** com palavra, **semáforo por área** (Nutrição, Pastagem, Sanidade, Rebanho, Rotina) com ícone + palavra, última visita × frequência contratada, renovação, alertas; cliente em implantação aparece "sem base ainda" |
| T-102 · Agenda · PC (vazia · pausado) | T-102 | — | Moldura copiada, conteúdo **não desenhado** |
| T-106 · Alertas · PC (vazia · pausado) | T-106 | — | Moldura copiada, conteúdo **não desenhado** |
| T-107 · Ações · PC (vazia · pausado) | T-107 | — | Moldura copiada, conteúdo **não desenhado** |
| _base PC (moldura S-01) | — | D-840 | Cópia da casca S-01 (página 02) sem conteúdo, usada como molde. O menu lateral passou a esticar com a altura da tela |
| _base celular (moldura S-02) | — | D-840 | Cópia da casca S-02 (página 02) sem conteúdo, usada como molde |

As molduras foram copiadas da página `02 · Cascas e navegação` (menu lateral, barra superior, barra inferior, logo original `src/assets/logo.svg`); a página 02 não foi alterada.

## 2. O que falta (quando a direção de arte for refeita)

- **PC:** T-102 Agenda (semana e mês, frequência contratada × feita, prazos de entrega), T-103 Roteiro da semana no mapa, T-105 Relatório de visita (rascunho por IA), T-106 Alertas (tratar com justificativa, gerar ação), T-107 Ações (validar concluídas), T-108 Despesas e km, T-109 Conhecimento e trilha, T-110 Assistente de IA (conversa com fontes, ações para confirmar, cota), T-111 Busca, T-112 Notificações, T-113 Previsão de núcleo, T-120 Novo cliente, **T-121 Assistente de implantação** (todas as etapas).
- **Celular:** todas as telas, em especial **T-104 Visita em andamento** (check-in GPS, roteiro ok/atenção/problema + foto + gerar ação, lançamentos de campo, áudio, km com foto do odômetro, check-out) e T-100/T-101 no celular.
- **Estados** (carregando, vazio, offline, erro, sem permissão) das telas do consultor.
- Prancheta "Componentes novos" desta onda (nenhum componente novo foi criado até a pausa; as duas telas prontas usam só peças da página 01 e da página 02).

## 3. Paridade: componente atual → prancheta

Os dois componentes de paridade da tarefa foram **lidos**, mas as pranchetas do assistente de implantação (T-121) **não foram desenhadas** antes da pausa. O que precisa aparecer, para a próxima rodada:

| Componente atual | Informações e ações a preservar | Prancheta prevista |
|---|---|---|
| `src/features/pastures/components/PastureImportacaoPage.tsx` | Enviar arquivo KML (hoje só `.kml`; aviso de `.kmz` ou arquivo malformado); retiro padrão opcional; lista de polígonos detectados com nome editável, retiro por pasto e capacidade (UA); **separação inteligente por retiro** (grupos pelo prefixo do nome, escolher retiro existente **ou** criar novo, "Pular"); mapa de pré-visualização só no PC (no celular, aviso "pré-visualização no computador"); "Salvar tudo" exige todos com retiro e **internet**; pula pastos que já existem no retiro (aviso com os nomes); "Cancelar"; aviso "cadastre ao menos um retiro" | T-121 · etapa Pastos (desenho e importação KML) · PC e celular — **não desenhada** |
| `src/features/herd/components/BulkLotForm.tsx` | Tabela de várias linhas: nome do lote, quantidade, pasto (pasto ocupado aparece bloqueado com o nome do lote), categoria (vaca, novilha, garrote, touro, bezerro(a), boi magro, boi), sexo, peso médio (kg), suplemento (ou nenhum); remover linha; "adicionar mais uma linha"; aviso de nome repetido; validação (quantidade, pasto já usado em outra linha); "Salvar todos os lotes (N)"; salva no aparelho quando offline | T-121 · etapa Lotes (composição, era estimada, raça) · PC e celular — **não desenhada** |

## 4. Conflitos

1. **Raça e era no cadastro em massa.** O `BulkLotForm` atual não tem era nem raça; a tarefa (D-312) pede era estimada e raça na etapa de lotes. A etapa nova precisa ter os campos atuais **mais** era (marcada "estimada") e raça.
2. **KMZ/GeoJSON.** O inventário fala em KML/KMZ/GeoJSON (T-283), mas o componente atual só aceita `.kml`. A tela nova deve aceitar os três ou deixar claro qual aceita.
3. **Importação exige internet.** O componente atual só salva pastos importados online, e o assistente de implantação precisa funcionar offline (D-311). A etapa Pastos precisa dizer o que funciona sem sinal.
4. Na T-101, o cliente em implantação ainda não tem nota de saúde; desenhei "sem base ainda" (D-043). **⚠ a confirmar** quando a nota passa a existir (desenhei "30 dias de lançamentos depois de abrir a fazenda").

## 5. Dúvidas para o dono

1. **Cliente novo sem nota:** na Carteira, quem está em implantação aparece "sem base ainda" até a fazenda ter 30 dias de lançamentos. Está bom esse prazo, ou a nota deve começar logo que a fazenda abrir?
2. **Cadastro de lotes na implantação:** hoje o cadastro em massa pede nome, quantidade, pasto, categoria, sexo, peso e suplemento. Na implantação vamos pedir também a **era aproximada** (mês/ano de nascimento) e a **raça**. A raça é obrigatória ou pode ficar em branco?
3. **Importar pastos sem internet:** na implantação, o consultor pode estar sem sinal na fazenda. Os pastos importados do arquivo podem ficar guardados no aparelho e subir depois, ou a importação continua exigindo internet como hoje?

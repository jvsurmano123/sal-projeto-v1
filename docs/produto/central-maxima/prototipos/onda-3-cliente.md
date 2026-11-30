# Onda 3C · Página do cliente: Visão, Rebanho e Nutrição (30/11/2026)

> Diário da onda 3C dos protótipos da Central Máxima.
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `05 · Cliente · Visão, Rebanho e Nutrição` (`p-5-0`).
> **Status: PAUSADO** por ordem do coordenador (30/11/2026): o dono não aprovou a qualidade visual das telas e a direção de arte vai ser refeita antes de continuar. Só a prancheta em andamento foi terminada; nada foi apagado.

---

## 1. Pranchetas

| Prancheta (nome no Paper) | Código | Decisões | Situação |
|---|---|---|---|
| T-200 · PBC · PC · consultor | T-200 | D-160 a D-169, D-043, D-140, D-154, D-161, D-164 | **Pronta** (sujeita à nova direção de arte) |
| T-200 · PBC · celular · consultor | T-200 | D-841, D-843 | Só a moldura (cabeçalho do cliente, tempo, atalhos, abas); conteúdo da aba vazio |
| Base · moldura PC (cópia da página 02) | — | D-841 | Moldura vazia para as próximas telas (cópia de "D-841 · Página do cliente · PC") |
| Base · moldura celular compacta | — | D-841 | Moldura do celular sem tempo, saúde e atalhos, para as abas Rebanho e Nutrição |

### O que a prancheta T-200 (PC, consultor) mostra
- Moldura da página 02 (menu lateral, barra superior, cabeçalho do cliente, seletor de fazenda, tempo, abas) com a aba **Visão** ativa.
- Barra do PBC: título "Visão · PBC", **período livre** (01/09/2026 – 30/11/2026, D-163), filtro ativo **Antes × depois** (D-167), **Ver como o cliente** (prévia da versão do dono, D-162) e **Exportar PDF** (ação principal, D-160).
- Faixa com o **índice de execução** 74/100 · Atenção e os componentes (cocho, sanitário, tratos, ações, lançamentos em dia, D-169) + **antes × depois** contra a linha de base (set–nov/2024, D-168): lotação, GMD de período, custo de suplementação, @/ha/ano.
- **4 blocos** (D-161):
  1. Área e pastagem: lotação **≈ estimada** com borda tracejada e "3 de 11 lotes sem pesagem" (D-043, D-140); eficiência de área; chuva × média; lotação × suporte por pasto com semáforo (cor + ícone + palavra); capim e invasoras.
  2. Rebanho e zootecnia: cabeças e UA, GMD de período com meta, mortalidade com semáforo, cabeças por categoria, natalidade.
  3. Nutrição e insumos: consumo × PAN (182 × 200 g/cab/dia, −9%), custo real × planejado (R$, só para quem vê), **demanda da semana em kg, sacos e viagens** e **distribuição por retiro** (paridade do Dashboard atual), estoque e próximas compras.
  4. Produção e metas: abates × plano tático, @ vendidas, ações abertas, metas do núcleo com semáforo.
- Cada bloco tem "Abrir … →" (drill-down, D-164).

## 2. Paridade (D-844): componente atual → onde foi coberto

Componentes lidos antes de desenhar (todos os da tarefa). Coluna "Situação" indica se já está desenhado.

| Componente atual | O que tem hoje | Onde vai ficar | Situação |
|---|---|---|---|
| `dashboard/DashboardPage` | Nome da fazenda, aprovações de transferência, aviso de dados do aparelho, atalhos Analytics Pastagens e Configurações, puxar para atualizar | T-200 (cabeçalho do cliente) e T-400 (aprovações na home do dono); Analytics → T-236; Configurações → T-284 | Parcial (T-200 PC) |
| `dashboard/StatCards` | Rebanho total; demanda semanal (kg); logística (sacos + viagens); consumo g/cab/dia real × meta com intervalo de dias no mês | T-200 blocos 2 e 3 (cabeças, demanda kg/sacos/viagens, consumo × PAN); intervalo → período livre | **Coberto** em T-200 PC |
| `dashboard/ConsumptionChart` (kg e sacos entregues) e `PlanVsActualChart` (meta × realizado) | Gráficos | T-221 fechamento (real × alvo) e detalhe do bloco 3 | A desenhar |
| Distribuição por retiro (kg) | Barras por retiro | T-200 bloco 3 (linha "Distribuição por retiro", abre detalhe) | **Coberto** (resumo) |
| `herd/HerdPage` | Abas Lotes · Nascimentos · Arquivados; botões Massa, Nascimentos, Novo lote; tabela Lote, Pasto, Cabeças, Peso, Suplemento, Meta g/dia; registrar morte, editar, excluir; selo do lote; histórico de mortes; selo de idade dos dados; "sem dados do campo" | T-210, T-213, T-214, T-215 | A desenhar |
| `herd/StatCards` | Total de animais em N lotes; consumo médio kg/dia por cabeça; consumo total diário | T-210 (faixa de resumo) | A desenhar |
| `herd/LotFilters` | Retiro (admin), período De/Até, botão Filtrar | T-210 (chips de filtro) | A desenhar |
| `herd/LotCard` + `MarcaDoLote` | Nome, pasto, cabeças, criado em, demanda 7 d, suplemento, editar/excluir; selo Com problema > Reversão pendente > Não enviado | T-210 celular (cartão da prancheta 09) | A desenhar |
| `herd/LotDetailsModal` | Categoria, sexo, peso médio, cabeças; composição por raça e sexo estimada; mortes fora da janela; não classificadas; excedente | T-211 | A desenhar |
| `herd/DeleteLotDialog` | Motivo, zerar animais (admin/capataz), arquivar × apagar | T-213 "Encerrar lote" (D-854) | A desenhar |
| `herd/ArchivedLotsTab` | Lote, pasto, animais zerados, data, motivo; desarquivar com aviso de contagem dupla | T-213 | A desenhar |
| `herd/BulkLotForm` | Nome, qtd, pasto (ocupado bloqueado), categoria, sexo, peso, suplemento; nome repetido; salva offline | T-214 | A desenhar |
| `herd/BirthHistoryTab` + `BirthFormModal` | Total, média mensal, maior mês; por mês: data, qtd, M/F, pasto, observações; reverter; aviso offline | T-215 | A desenhar |
| `mortality/DeathHistoryTab` | Data, lote, qtd, causa, registrado por, estado de envio; reverter (admin) / descartar pendente | T-215 | A desenhar |
| `herd/AvisoLancamentosParados` | Aviso de lançamentos parados | T-501 + alerta D-191 (fora desta onda) | — |
| `supplements/SupplementsPage` + `SupplementCard` | Portfólio: nome, meta g/cab/dia, editar, excluir, fórmula (ingredientes em g, soma × meta), lotes que usam; atalhos Fabricação e Estoque | T-222 | A desenhar |
| `supplements/SupplementForm` | Novo suplemento: nome + consumo g/cab/dia ("base do romaneio semanal") | T-222 | A desenhar |
| `confinement/**` | Painel, métricas (GMD, GDC, rendimento, conversão, eficiência, peso carcaça, dias, custos, preço @, lucro/cab), gráficos, histórico, lançamento por retiro, copiar dados | T-224 (indicadores **calculados**, D-123) | A desenhar |
| `replacement/**` | Total de animais, peso médio, preço médio/animal, preço @, períodos; gráficos; histórico; lançamento mensal (frete, comissão) | T-216 (calculado dos eventos de compra e venda, D-073) | A desenhar |

## 3. Componentes novos
Nenhum ainda. Previstos: faixa "antes × depois" (já usada no T-200), barra do documento versionado (T-290), resumo de impacto (T-291), composição do lote (T-211).

## 4. Conflitos
1. **Confinamento:** a tarefa coloca T-224 em Nutrição; D-864 diz "dentro de Rebanho (fazenda) e nas abas Rebanho/Nutrição (Máxima)". Proposta: aba Nutrição na Máxima, Rebanho no menu do dono.
2. O Dashboard atual mostra "Rebanho total" como "Cabeças sob gestão direta"; no PBC virou "Rebanho" com UA estimada ao lado (D-140).

## 5. Dúvidas para o dono
1. No PBC, o "antes × depois" fica **sempre visível** no topo (como desenhado) ou só quando a pessoa liga o filtro?
2. O **índice de execução** deve aparecer também para o dono da fazenda, ou é só interno da Máxima?

## 6. O que falta (pausado)
- T-200: versão do **dono** (sem visões internas e sem R$ para quem não vê), notas **públicas e privadas** nos indicadores, detalhamento (drill-down) e a versão **celular** com conteúdo.
- T-201 linha do tempo; T-210 a T-216 (Rebanho); T-220 a T-224 (Nutrição); documento versionado T-290 a T-294 aplicado ao PAN; estados (carregando, vazio, offline, erro, sem permissão).
- Tudo isso aguarda a nova direção de arte. As molduras-base (PC e celular compacta) ficaram prontas na página 05 para retomar.

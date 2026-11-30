# Onda 3C · Página do cliente: Visão, Rebanho e Nutrição (30/11/2026)

> Diário da onda 3C dos protótipos da Central Máxima.
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `05 · Cliente · Visão, Rebanho e Nutrição` (`p-5-0`).
> **Status:** concluída (fechamento A em 30/11/2026: celulares T-211, T-212, T-220, T-221 e prancheta de estados). Retomada no design system **original** (página `01 · Design system` + cascas da página `02`), por decisão do dono. As páginas "00 · Direção de arte" e o arquivo "Variacoes design system" não foram usados.
> Nada de código, `DESIGN.md`, inventário ou registro de decisões foi alterado. Sem operações git.

---

## 1. Organização da página

As pranchetas estão em linhas:

| Linha (y no canvas) | Conteúdo |
|---|---|
| 0 | **Visão**: PBC consultor (PC), PBC fazenda/só leitura (PC), gaveta de detalhamento, linha do tempo, PBC celular |
| 2000 | **Rebanho**: T-210 a T-216 no PC + celulares de T-210, T-211 e T-212 |
| 4400 | **Nutrição**: PAN com barra do documento, documento versionado (T-291 a T-294), fechamento, fórmulas, dieta, confinamento + celulares de T-220 e T-221 + prancheta **Estados · Rebanho e Nutrição** (x 10200) |
| 9600 | Moldura-base do PC (cópia da página 02) |

**Moldura.** As pranchetas principais de Visão (T-200 consultor e dono) usam a casca **completa** da página 02 (menu lateral, barra superior, cabeçalho do cliente com seletor de fazenda, tempo e abas). As demais telas de PC usam uma **moldura resumida** (trilha + 9 abas, com a aba certa ativa), para caber o conteúdo; na implementação, todas vivem dentro da mesma casca S-01/S-03. Os celulares usam a casca S-02 da página 02, em versão compacta (sem tempo e atalhos) nas abas Rebanho e Nutrição.

## 2. Pranchetas → código → decisões

| Prancheta (nome no Paper) | Código | Decisões | O que mostra |
|---|---|---|---|
| T-200 · PBC · PC · consultor | T-200 | D-160 a D-169, D-043, D-140, D-154, D-164 | Período livre; antes × depois contra a linha de base; índice de execução; 4 blocos; lotação **≈ estimada** (tracejada); demanda da semana (kg, sacos, viagens) e distribuição por retiro (paridade do Dashboard); **notas pública e privada**; **visões internas** (alertas internos e benchmark, "o cliente não vê"); Exportar PDF; "Ver como o cliente" |
| T-200 · PBC · PC · fazenda · perfil só leitura (sem R$) | T-200 / T-400 | D-162, D-054, D-166, D-058 | Casca S-03; aviso "perfil só leitura: R$ ocultos"; mesmos blocos **sem visões internas, sem nota privada e sem R$** (custo trocado por "suplemento distribuído"); comentários públicos da consultora; entregas recebidas; item "Aprovações" some para quem não aprova |
| T-200 · PBC · celular · consultor | T-200 | D-841, D-843 | Período, ver como cliente, PDF; índice de execução; 4 blocos em lista (cada um abre o detalhe); antes × depois |
| T-200 · PBC · detalhamento (gaveta) + nova nota · PC | T-200 | D-164, D-165, D-331 | Gaveta 480 px: Fazenda › Retiro › pastos, UA/ha por pasto com semáforo, pasto vedado fora da conta, "≈" para lote sem pesagem; caixa de nota com **Pública / Privada** |
| T-201 · Linha do tempo da fazenda · PC | T-201 | D-604 a D-607 | Filtros por tipo e período, feed por dia (alerta, pesagem, entrega vista, avaliação de pasto, ação), "Abrir ›"; regra de permissão no rodapé |
| T-210 · Rebanho · lotes · PC | T-210 | D-061, D-822, D-854, D-864 | Subnavegação (Lotes · Projeção · Históricos · Compras e vendas · Encerrados); resumo (total, UA, consumo médio, consumo diário); busca + chips (retiro, categoria, criado de/até, situação) + Exportar Excel; tabela código, lote, local, composição, cabeças, UA, peso/pesagem, suplemento, meta, situação, ações; selo único por lote |
| T-211 · Lote · detalhe · PC | T-211 | D-061, D-065, D-142, D-143, D-605, D-070 | Ações (transferir, morte, editar, **encerrar lote**, lançar pesagem); indicadores; **composição categoria × sexo × era × raça × cabeças × peso** + não classificadas + aviso de desmama; **cochos e suplementos** com instrução em sacos; **GMD de período** e **GMD de ciclo** ("na saída"); linha do tempo do lote |
| T-212 · Projeção de rebanho · editor · PC | T-212 + T-290 | D-075, D-076, D-319 a D-322 | Barra do documento (rascunho, base v2, trava, publicar); índices sugeridos × ajustados; grade categoria × mês com épocas, célula alterada e célula em edição; compras e vendas planejadas (abate travado vindo do Plano Tático); **original × atual** com alerta acima de 5% |
| T-213 · Lotes encerrados + encerrar lote · PC | T-213 | D-854, D-826 | Tabela (motivo, animais zerados, GMD de ciclo, Reabrir); confirmação de reabrir com aviso de contagem dupla; modal "Encerrar lote" com motivo, observação e zerar cabeças |
| T-214 · Cadastro de lotes em massa · PC | T-214 | D-061, D-332 | Grade editável (nome, cabeças, pasto, categoria, sexo, era, raça, peso, suplemento); erro de nome repetido; pastos ocupados bloqueados; colar do Excel; salvar no aparelho sem sinal |
| T-215 · Históricos de eventos · PC | T-215 | D-333, D-334, D-055 | Chips por tipo (nascimentos, mortes, transferências, ajustes), filtros, Exportar; resumo de nascimentos (total, média mensal, maior mês); lista por mês com envio e ações Reverter / Descartar / Corrigir |
| T-216 · Compras e vendas de animais · PC | T-216 | D-073, D-074, D-055, D-054 | Calculado dos eventos; indicadores (comprados, vendidos/abatidos, peso médio, preço/animal, @ compra × venda); gráficos (volume por mês, preço da @); histórico com frete, comissão, GTA/romaneio e aprovação |
| T-220 + T-290 · PAN · editor · PC | T-220 + T-290 | D-080, D-081, D-300 a D-304 | Barra do documento; grade categoria × mês com épocas, suplemento sob o valor; células **alterada**, **editando**, **inválida (> máximo)**, **sem cabeças** e **sem plano**; painel de pendências para publicar, edição da célula com consumo de referência da fórmula, prévia do impacto |
| T-291 a T-294 · Documento versionado aplicado ao PAN · PC | T-291 a T-294 | D-170 a D-175, D-303, D-338, D-724 | **Publicar** (vigência, resumo v2 × v3, o que mudou); **Aprovação** (consultor marcado envia; gestor aprova ou devolve); **Entregar** (prévia do PDF com logo original, comentário, link com validade, WhatsApp, baixar); **Histórico** (versões, quem viu e quando, "mudou após a entrega → emitir revisão") |
| T-221 · Fechamento de consumo · PC | T-221 | D-086 a D-093, D-307, D-308 | Barra do documento; resumo (real × alvo, custo real × planejado, fora da tolerância, distribuído); **por categoria abrindo por lote** com tolerância e situação; gráfico real × alvo (fora da tolerância em dourado); **sugestão de ajuste de fórmula** (manter o núcleo por cabeça) com aceitar/editar/recusar; comentário da entrega |
| T-222 · Fórmulas e versões · PC | T-222 | D-084, D-085, D-308, D-309 | Novo suplemento (nome + consumo de referência); portfólio (referência, versão, lotes, fórmula/editar/excluir); fórmula com ingredientes (núcleo do catálogo) em kg/t e g/cab/dia, total ✓; versões; lotes que usam; atalhos Fabricação e Estoque |
| T-223 · Dieta planejada · PC | T-223 | D-122 | Sistemas de terminação; fases × kg/cab/dia × composição; necessidade de insumos do próximo giro, ligada à projeção de insumos |
| T-224 · Confinamento · PC | T-224 | D-123, D-864 | Indicadores **calculados** (GMD, GDC, rendimento, conversão, eficiência, peso de carcaça, dias, custos, custo da @, lucro/cab); giros com entrada/saída, "≈" e "na saída" no giro em andamento |
| T-210 · Rebanho · lotes · celular | T-210 | D-843, D-840 | Subnavegação em chips, resumo, busca e filtro, cartões de lote (LotCard) com selo, botões Nascimento e Novo lote (fechamento A: botão "Novo lote" ganhou o fundo verde que faltava) |
| T-211 · Lote · detalhe · celular | T-211 | D-061, D-065, D-142, D-143, D-843 | Voltar a Lotes; selo Enviado; Lançar pesagem, Transferir e menu ⋮ aberto (morte, editar, **encerrar lote**); indicadores (cabeças/UA, peso médio com data da pesagem, **GMD do período** com semáforo, **GMD do ciclo "na saída"** tracejado); composição categoria × sexo × era × raça × cabeças × peso + não classificadas + aviso; cocho e suplemento com instrução em sacos e demanda 7 d; linha do tempo do lote |
| T-212 · Projeção de rebanho · celular (D-843) | T-212 + T-290 | D-075, D-076, D-319 a D-322, D-843 | Barra do documento compacta (rascunho, base v2, trava, salvar, publicar); índices em lista (ajustado × sugerido tracejado); **uma categoria por vez** com setas; meses em lista vertical agrupados por época, mês alterado no rascunho; compras e vendas (abate **travado** do Plano Tático); original × atual |
| T-220 · PAN · editor · celular (D-843) | T-220 + T-290 | D-080, D-081, D-300 a D-304, D-843 | Chips PAN/Fechamento/Fórmulas/Dieta; barra do documento com **Publicar bloqueado** e motivo; pendências para publicar; uma categoria por vez; meses em lista com suplemento e g/cab/dia; célula **inválida** em edição com a mensagem de como resolver; impacto v3 × v2 |
| T-221 · Fechamento de consumo · celular | T-221 | D-086 a D-093, D-307, D-308 | Barra do documento (rascunho, recalcular, entregar); 4 indicadores; lista por categoria com real/alvo, variação e selo (cor + ícone + palavra), Garrote aberto por lote com "Abrir ›"; total; **sugestão de ajuste de fórmula** (recusar/editar/aceitar); comentário da entrega; link para o gráfico real × alvo |
| Estados · Rebanho e Nutrição | — | Inventário seção 0, D-043, D-140, D-319, D-857, D-058 | 1 carregando (grade do PAN); 2a vazio (sem PAN do ano, criar da projeção); 2b vazio (lote sem pesagem, "≈" e tracejado); 3 offline do editor (neutro, o que funciona e o que é só online); 4 erro do fechamento (causa + "Ver as 3 pendências" + tentar de novo); 5 sem permissão (fazenda abre o editor do PAN por link) |
| Base · moldura PC (cópia da página 02) | — | D-841 | Casca vazia para reaproveitar |

## 3. Paridade (D-844): componente atual → onde foi coberto

| Componente atual | O que tem hoje | Onde ficou |
|---|---|---|
| `dashboard/DashboardPage` | Nome da fazenda, aprovações de transferência, aviso de dados do aparelho, atalhos Analytics e Configurações, puxar para atualizar | T-200 (cabeçalho do cliente); aprovações no menu S-03 (T-403); Analytics → T-236 (onda 6); Configurações → T-284 |
| `dashboard/StatCards` | Rebanho total; demanda semanal kg; logística sacos + viagens; consumo g/cab/dia real × meta com intervalo de dias | T-200 blocos 2 e 3; intervalo → período livre |
| `dashboard/ConsumptionChart`, `PlanVsActualChart` | Kg/sacos entregues; meta × realizado | T-221 (real × alvo) e bloco 3 do PBC |
| Distribuição por retiro (kg) | Barras por retiro | T-200 bloco 3 (abre detalhe) |
| `herd/HerdPage` | Abas Lotes · Nascimentos · Arquivados; Massa, Nascimentos, Novo lote; tabela; morte, editar, excluir; histórico de mortes; selo de idade dos dados; "sem dados do campo" | T-210 (PC e celular), T-211 celular (morte, editar, encerrar), T-213, T-214, T-215; "sem dados" → prancheta Estados (2b) |
| `herd/StatCards` | Total em N lotes; consumo médio kg/dia; consumo total diário | Resumo do T-210 |
| `herd/LotFilters` | Retiro (admin), De/Até, Filtrar | Chips do T-210 |
| `herd/LotCard` + `MarcaDoLote` | Nome, pasto, cabeças, criado em, demanda 7 d, suplemento, editar/excluir; selo | Cartões do T-210 celular; selos na tabela do PC |
| `herd/LotDetailsModal` | Categoria, sexo, peso, cabeças; composição por raça e sexo; mortes fora da janela; não classificadas; excedente | T-211 PC e celular (composição completa + avisos) |
| `herd/DeleteLotDialog` | Motivo, zerar animais, arquivar × apagar | Modal "Encerrar lote" no T-213 (D-854) |
| `herd/ArchivedLotsTab` | Lote, pasto, animais zerados, data, motivo, desarquivar com aviso | T-213 |
| `herd/BulkLotForm` | Nome, qtd, pasto (ocupado bloqueado), categoria, sexo, peso, suplemento, nome repetido, offline | T-214 (+ era e raça) |
| `herd/BirthHistoryTab` / `mortality/DeathHistoryTab` | Totais, média, maior mês, por mês; data, lote, qtd, causa, registrado por, envio; reverter/descartar | T-215 |
| `supplements/SupplementsPage` + `SupplementCard` + `SupplementForm` | Portfólio, meta g/cab/dia, editar, excluir, fórmula (ingredientes, soma × meta), lotes que usam, Fabricação, Estoque, novo suplemento | T-222 |
| `confinement/**` | Métricas, gráfico, histórico, lançamento por retiro, copiar dados | T-224 (calculado; lançamento manual sai por D-123; "copiar dados" vira Exportar Excel) |
| `replacement/**` | Totais, peso, preço/animal, preço @, períodos, gráficos, histórico, lançamento mensal | T-216 (calculado dos eventos; lançamento mensal sai por D-073) |

## 4. Componentes novos (desenhados nas próprias telas)
- **Barra do documento versionado (T-290)**: nome, estado, base, trava, histórico, salvar rascunho, entregar, publicar (T-212, T-220, T-221).
- **Faixa antes × depois** e **índice de execução** (T-200).
- **Nota pública/privada** (selo + composição na gaveta).
- **Composição do lote** (tabela categoria × sexo × era × raça).
- **Célula da grade do PAN** com valor + suplemento e estados alterada / editando / inválida / sem cabeças / sem plano.
- **Resumo de impacto** e **diferença entre versões** (T-291), **prévia de PDF** (T-293), **histórico com visualizações** (T-294).
- **Moldura resumida** do cliente (trilha + abas) para pranchetas de conteúdo.

## 5. Conflitos
1. **Copiar mês × D-304.** O `DESIGN.md` (grade do PAN) cita "Copiar mês →", mas D-304 diz que não há preencher período nem copiar categoria. Segui D-304 (sem cópia).
2. **Confinamento:** a tarefa coloca T-224 em Nutrição; D-864 diz Rebanho (fazenda) e Rebanho/Nutrição (Máxima). Ficou na aba Nutrição da Máxima.
3. **Gráficos do confinamento e da reposição:** a evolução mensal de GMD/preço virou tabela de giros (confinamento) e dois gráficos (compras e vendas). **Resolvido (seção 35):** gráfico de GMD mantido (paridade).
4. **Secundário não entrega:** no T-292 quem envia para aprovação é a responsável (D-339).

## 6. O que ficou de fora (motivo)
**Fechamento A (30/11/2026): concluído.** O que tinha ficado de fora quando a conexão com o Paper caiu foi desenhado:
- ✅ **Celulares** de T-211 (lote), T-212 (projeção), T-220 (PAN) e T-221 (fechamento): conteúdo completo dentro das molduras que já existiam.
- ✅ **Estados** (carregando, vazio, offline, erro, sem permissão) aplicados a Rebanho e Nutrição, na prancheta "Estados · Rebanho e Nutrição" (linha de Nutrição, x 10200).
- Prancheta própria de "Componentes novos": continua sem prancheta separada (os componentes estão listados na seção 4 e desenhados dentro das telas).

## 7. Dúvidas para o dono (respondidas pelo dono em 01/12/2026, seção 35 do registro)

| # | Dúvida | Resposta | Aplicado no Paper (página 05) |
|---|---|---|---|
| 1 | "Antes × depois" sempre visível ou por filtro | Proposta aceita: **ligado por filtro** no PBC | Aplicado no PBC do dono (página 08, comentário do dono). **D-887 (01/12/2026):** aplicado também no PBC do consultor (T-200 PC: chip ativo "Antes × depois" trocado pelo filtro "Comparar com a entrada", faixa fixa removida, índice de execução mantido e marcado "só Máxima"; T-200 celular: faixa trocada pelo filtro) e no PBC "fazenda · só leitura" (D-886) |
| 2 | Índice de execução para o dono | **D-876**: só para a Máxima (ajusta D-169) | T-200 "fazenda · só leitura": cartão do índice removido; no T-200 do consultor (PC e celular) continua |
| 3 | Abate travado na projeção | Proposta aceita: travado, vem do Plano Tático | Sem mudança |
| 4 | Célula do PAN sem animais "— 0 cab" | Proposta aceita | Sem mudança |
| 5 | Gráfico de GMD do confinamento | Proposta aceita: mantido (paridade) | Sem mudança |
| 6 | PAN sem internet no PC | Proposta aceita: edição offline com a trava de rascunho (D-208) | Quadro de estados: "⚠ a confirmar" trocado pela regra (D-208) |
| 7 | Fechamento com distribuição pendente | **D-877**: calcula assim mesmo, marcado "≈ incompleto" | Quadro de estados, caso 4: de "Erro · não calculou" para "≈ Incompleto · distribuição pendente" (fundo estimado, borda tracejada, "Abrir fechamento ≈" + "Ver as 3 pendências") |

Também nesta rodada: a barra "Lotação × suporte" dos PBCs (consultor e só leitura) passou às faixas do **D-882** ("3 sobrando pasto · 2 lotados demais"; sem "atenção").

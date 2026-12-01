# Onda 4D · Gestor, diretoria e padrões Máxima (30/11/2026)

> Diário da onda 4D dos protótipos da Central Máxima. Base: design system original (página `01 · Design system`, D-850 a D-858), marca D-859 e cascas da página `02 · Cascas e navegação` (S-01, D-860 a D-867).
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `09 · Gestão e padrões`.
> Nada de código, `DESIGN.md`, inventário ou registro de decisões foi alterado. Sem operações git.

---

## 1. Pranchetas

Todas as telas de PC usam a moldura S-01 copiada da página 02 (logo original `src/assets/logo.svg`, barra superior com busca, Assistente e sino). O menu lateral foi montado com o bloco **Gestão** e **Diretoria** da prancheta "Menus por papel" (página 02), com o seletor de região no topo (D-867). O item ativo de cada tela aparece marcado no menu.

| Prancheta (nome no Paper) | Código | Decisões | O que mostra |
|---|---|---|---|
| _base PC gestor/diretoria (moldura S-01) | S-01 | D-840, D-050, D-867 | Molde vazio com o menu do gestor/diretoria: Rotina, Gestão, Diretoria, Padrões, Apoio |
| T-300 · Equipe · PC (gestor) | T-300 | D-186, D-640, D-342, D-171 | Abas da home do gestor (Equipe · Carteira da região · Previsão de núcleo); 4 indicadores (visitas feitas × contratadas, entregas em dia, clientes no vermelho, carga média); tabela por consultor com visitas, entregas em dia, alertas, clientes no vermelho, **carga (h × capacidade-alvo)** e situação (Sobrecarga, Crítico, Na meta, **Troca temporária**); consultor com aprovação marcada; linha de total; Exportar; botão "Distribuir carteira" |
| T-301 · Carteira da região · PC (gestor) | T-301 | D-186, D-643, D-624, D-338 | Nota média **com satisfação** e distribuição Na meta / Atenção / Crítico; filtro por consultor; colunas cliente, responsável, saúde (número + palavra), áreas fora da meta (por palavra), NPS, renovação e "cliente em risco"; cliente em implantação "sem base ainda" |
| T-302 · Previsão de núcleo · PC (gestor) | T-302 | D-118 | Agrupar por núcleo / consultor / cliente / região; faixa de épocas (águas/seca); gráfico de barras de 12 meses; grade núcleo × mês em toneladas com total; aviso "só previsão, não compara com vendas e não gera pedido"; clientes sem PAN não somam |
| T-303 · Aprovações · entregas · PC (gestor) | T-303, T-292 | D-171, D-338 | Lista de entregas de consultores marcados (mais antigas primeiro) + detalhe: estado, resumo de impacto, diferença para a versão anterior, comentário obrigatório para devolver, **Devolver com comentário** / **Aprovar** (o consultor publica depois, proposta aceita na seção 35) |
| T-303 · Aprovações · despesas e km · PC (gestor) | T-303 | D-636, D-637 | Por consultor no mês; detalhe com km × R$/km, despesas, comprovantes (fotos do odômetro, nota fiscal), km estimado "≈" quando falta foto; devolver itens marcados / aprovar o mês; atalho para o relatório de reembolso (PDF) |
| T-304 · Contratos e renovações · PC (gestor) | T-304 | D-622 a D-625 | Indicadores (renovam em 90 dias, clientes em risco, mensalidades); tabela com vigência, mensalidade, frequência por fazenda, saúde, renovação e "preparar retrospectiva"; contrato aberto na gaveta (vigência, reajuste, fazendas e visitas, PDF assinado, editar, registrar renovação) |
| T-305 · Capacidade e custo · PC (diretoria, com margem) | T-305 | D-638, D-639, D-640, D-637 | Carga por consultor com linha de 100%; regra das horas (visita + escritório estimado); custo por cliente (horas de visita, horas de escritório ≈, despesas, custo); **Mensalidade e Margem marcadas "só diretoria"**; nota: o gestor vê a mesma tela sem essas colunas |
| T-306 · Satisfação · PC (gestor) | T-306 | D-641, D-642, D-643 | Aviso "não visível ao consultor"; NPS trimestral com promotores/neutros/detratores; notas rápidas 1–5 de visita e entrega; respostas recentes com comentário; tabela por consultor |
| T-307 · Distribuir carteira · PC (gestor) | T-307 | D-340, D-342 | Lista de clientes com responsável e secundário editáveis, seleção em massa ("Mover para…"), linhas alteradas marcadas; **impacto na carga** antes → depois; modal **Troca temporária** (quem cobre, período, volta sozinha, carga de quem cobre) |
| T-308 · Relatório gerencial · PC (gestor) | T-308 | D-187 | Configurar período, região (gestor fixo na dele), seções; "Margem por cliente" só para diretoria; prévia A4 com logo original, resumo, indicadores e carga da equipe; Gerar PDF e Exportar planilha |
| T-309 · Custo de IA · PC (diretoria) | T-309 | D-652, D-648 | Gasto × orçamento com projeção do mês; pessoas que usaram; perto da cota; onde o dinheiro vai (por tipo de uso); consumo por pessoa com barra de cota e situação (bloqueado até dia 1º, perto da cota, normal); cotas por papel |
| _base PC diretoria técnica · Padrões (moldura S-01) | S-01 | D-046 | Molde com o item "Padrões e versões" aberto e os 14 subitens (T-600 a T-613) |
| T-600 · Padrões · visão geral e versões · PC | T-600 | D-046, D-047 | As 3 regras de versão (cálculo vivo muda na hora, plano publicado mantém a versão, consultor recebe aviso); tabela dos 13 padrões com versão em uso, publicação, planos em versão antiga e rascunho pendente |
| T-601 · Categorias animais · editor (rascunho v8) · PC | T-601, T-290, T-291, T-294 | D-060, D-102, D-140, D-047 | Barra do documento; tabela categoria / sexo / idade / peso de referência / UA / % PV / "passa a ser" com estados alterado, editando e inválido; **modal Publicar v8** (recalcula cálculos vivos, planos mantêm a v7, consultores avisados, nota da versão, bloqueio enquanto houver célula inválida); histórico de versões com "comparar duas versões" |
| T-602 · Forrageiras · publicado (leitura) · PC | T-602 | D-913, D-911, D-916 | ✅ **Refeita na issue #312 (01/12/2026)**: a grade capim × mês saiu; entrou a tabela por forrageira (produção, diferimento, densidade, dias de safra, alturas e suporte calculado). Ganhou o editor "rascunho v5" e a tela "Parâmetros de manejo". Ver [`nucleo-312.md`](nucleo-312.md) |
| T-606 · Metas e faixas do semáforo · editor · PC | T-606 | D-151, D-154 | Núcleo obrigatório × opcionais; faixas por indicador com lógica maior/menor/perto é melhor (GMD, mortalidade, consumo vs PAN, lotação); status com cor + ícone + palavra |
| T-608 · Pesos da nota de saúde e tempos · editor · PC | T-608 | D-156, D-643, D-639, D-640 | Pesos dos 4 componentes com soma 100%; satisfação "só gestor e diretoria"; prévia do efeito na carteira real; tempos de escritório por entrega; capacidade-alvo por tipo de consultor |
| T-609 · Roteiro de visita · editor · PC | T-609 | D-182 | Seções e itens arrastáveis; tipo de resposta (ok/atenção/problema, número, escala, calculado); foto obrigatória; gera ação; painel do item selecionado com recomendação ligada (T-610) |
| T-611 · POPs · editor de um POP · PC | T-611 | D-600 a D-603, D-862 | Editor com passos numerados, foto, vídeo e bloco de atenção; propriedades: módulo do campo, quem vê, mídia (só com sinal), vínculo com insumo |
| T-603 a T-613 · demais editores de padrão (mesmo modelo da T-601) | T-603, T-604, T-605, T-607, T-610, T-612, T-613 | D-047, D-102, D-111, D-140, D-151, D-171, D-182, D-184, D-802 | ✅ **Concluída no fechamento B.** Galeria dos 7 editores com a mesma barra do documento da T-601 (rascunho/publicado, alterações, Publicar vN ou Criar rascunho): T-603 fator de condição (escore 1–5) + tolerância mín./máx. g/cab/dia com célula alterada e inválida (publicar desligado); T-604 insumos (tipo, kg/saco, fabricante, ativo/desativado em uso); T-605 modelo sanitário (vacina, categoria·idade, mês, obrigatória por UF); T-607 alertas (limite, gravidade com ícone + palavra, prazo); T-610 recomendações (área, gatilho do roteiro, texto padrão); T-612 causas de morte e raças (abas, liga/desliga, nunca apaga item usado); T-613 artigos e trilha (ordem arrastável, trilha, público) |
| Entregas · modelo de PDF Máxima (capa · página interna · última página) | Entregas, T-308 | D-173, D-859, D-043 | ✅ A4 em 3 páginas. **Capa**: faixa dourada, logo original, tipo da entrega, título Newsreader, fazenda, ficha (consultora, versão, vigência), selo original no rodapé. **Página interna**: cabeçalho (logo + fazenda + entrega), tabela categoria × mês com total em sacos, comentário da consultora, rodapé "v3 · publicada em … por … · gerado em …" + "página N de M". **Última página**: o que mudou desde a versão anterior, tabela de versões, assinatura da consultora e "recebido no app" |
| T-300 · Equipe · celular (gestor) | T-300 | D-186, D-640, D-342 | ✅ Casca S-02 com barra inferior do gestor (Meu dia · **Equipe** · **Aprovações** · Alertas · Mais, proposta aceita na seção 35); abas Equipe/Carteira/Núcleo; 2 indicadores com semáforo; lista por consultor (situação, visitas, entregas em dia, clientes no vermelho, **barra de carga**, troca temporária); "Ver os 7 consultores"; distribuir e exportar ficam no PC |
| T-303 · Aprovações · celular (gestor) | T-303 | D-171, D-338 | ✅ Chips Entregas (4) / Despesas e km (2); entrega mais antiga aberta (impacto, ver diferença, comentário obrigatório para devolver, Devolver desligado sem comentário, Aprovar 48 px); fila das demais; responder precisa de internet |
| T-304 · Contratos e renovações · celular (gestor, via Mais) | T-304 | D-622 a D-625 | ✅ Indicadores (renovam em 90 dias, em risco); chips de filtro 44 px; cartões por cliente com vencimento, saúde, fazendas, frequência, selo (em risco / renova em N d / renovado) e "Preparar retrospectiva"; R$ só para quem pode ver |
| Estados · Gestão e padrões | — | D-642, D-638, D-118 | ✅ Carregando (T-300), vazio (T-302 sem PAN publicado), offline (editor de padrão só leitura), erro (T-308 PDF que falhou, com Tentar de novo e Exportar planilha), sem permissão (consultor abre T-306 por link; gestor na T-305 não vê Mensalidade/Margem) |
| Componentes novos · Gestão e padrões | — | — | ✅ Barra de carga (4 estados, inclusive estimado tracejado), selos de versão e de acesso, barra de cota, linha de distribuição de carteira, cabeçalho e rodapé de PDF |

## 2. Paridade (D-844)

Nenhuma rota atual é substituída por telas desta onda (seção 11.1 do inventário): gestor, diretoria e Padrões Máxima são áreas novas. Componentes atuais conferidos:

| Tela/componente atual | Onde foi coberto |
|---|---|
| `features/approvals/ApprovalsPage` + `reports/TransferApprovals` (aprovações de transferência da fazenda) | **Não é desta onda**: vai para T-403 (dono/gerente). A T-303 é a aprovação interna da Máxima (entregas e despesas) |
| `features/users/TeamTable`, `TeamCard` (equipe da fazenda) | **Não é desta onda**: vai para T-406. A T-300 é a equipe da Máxima |
| `reports/ExportPanel` (PDF/Excel) | Padrão de exportação reaproveitado: Exportar nas tabelas da T-300/301/304/306, Gerar PDF + Exportar planilha na T-308 |

## 3. Componentes novos (desenhados dentro das telas)

- **Barra de carga** (h × capacidade-alvo, com marca tracejada de 100%) · T-300, T-305, T-307.
- **Faixa de semáforo editável** (segmentos com cor + ícone + palavra, lógica maior/menor/perto) · T-606.
- **Linha de distribuição de carteira** (responsável/secundário editáveis, "• alterado") · T-307.
- **Selo "só diretoria"** (cadeado, cor de conflito) para colunas restritas · T-305.
- **Barra de cota** (uso × cota mensal) · T-309.
- Item de menu "Padrões e versões" aberto com subitens · moldura dos padrões.

✅ Fechamento B (30/11/2026): prancheta **"Componentes novos · Gestão e padrões"** feita, com barra de carga, selos de versão e de acesso ("Rascunho vN", "Publicado vN", "N planos na vX", "Só diretoria", "Desativado · em uso", "Troca temporária"), barra de cota, linha de distribuição de carteira e cabeçalho/rodapé de PDF.

## 4. O que ficou de fora (e por quê)

**Fechamento B (30/11/2026): todas as pendências abaixo foram desenhadas** (ver as linhas marcadas com ✅ na seção 1).

Continua de fora: o celular das outras telas do gestor e da diretoria (T-301, T-302, T-305 a T-309) e dos editores de padrão. Motivo: são telas de PC por natureza (tabelas largas; um padrão mexe no cálculo de 148 fazendas). No celular fica só a consulta rápida de T-300, T-303 e T-304.

Registro do que estava pendente antes do fechamento B:
- ✅ **T-603, T-604, T-605, T-607, T-610, T-612, T-613**: prancheta criada vazia. Seguem o mesmo editor da T-601. Colunas previstas: T-603 fator de condição (escore 1–5 → fator) e tolerância por suplemento (mín./máx. g/cab/dia); T-604 insumo, tipo (núcleo, mineral, proteinado), embalagem (kg/saco), fabricante; T-605 modelo, vacina/procedimento, idade/categoria, mês, UF obrigatória; T-607 alerta, limite, gravidade, prazo de entrega (dias); T-610 recomendação, área, gatilho, texto padrão; T-612 lista de causas de morte e de raças (ativar/desativar, nunca apagar com uso); T-613 artigo, trilha, ordem, público.
- ✅ **Layout de PDF das entregas (modelo Máxima)**: não desenhado. Existe só a prévia do relatório gerencial na T-308 (logo original, cabeçalho com sobretítulo, título Newsreader, rodapé "gerado em… · página").
- ✅ **Celular** (consulta rápida): T-300 Equipe, T-303 Aprovações e T-304 Contratos no celular não foram desenhados.
- ✅ **Estados** (carregando, vazio, offline, erro, sem permissão) desta onda: não desenhados; seguem a prancheta "Estados transversais" da página 02. Casos próprios a desenhar: consultor que abre T-306 por link (sem permissão), gestor que abre a Margem (sem permissão), Previsão de núcleo sem nenhum PAN publicado (vazio), editor de padrão offline (só leitura).
- ✅ Prancheta "Componentes novos".

## 5. Conflitos

1. **Quem publica depois da aprovação (T-303).** D-338 diz que o gestor não publica; D-171 diz que a entrega do consultor marcado passa pela aprovação. Desenhei "Aprovar" e a nota "depois de aprovado, o consultor publica e entrega" → **resolvido (seção 35):** o consultor publica.
2. **Faixas da margem (T-305).** Não há decisão sobre quando a margem é "crítica". Usei Crítico abaixo de 20% e Atenção abaixo de 35% → **resolvido (seção 35):** Crítico abaixo de 20% (padrão da diretoria).
3. **Capacidade-alvo e tempos de escritório** foram postos dentro do padrão T-608 (nota de saúde e tempos), porque D-639 diz que o tempo padrão é da diretoria e o inventário junta "pesos da nota de saúde e tempo padrão por entrega" na T-608.

## 6. Dúvidas para o dono (respondidas pelo dono em 01/12/2026, seção 35 do registro)

| # | Dúvida | Resposta | Aplicado no Paper (página 09) |
|---|---|---|---|
| 1 | Quem publica o PAN aprovado | Proposta aceita: o consultor publica depois da aprovação do gestor | "⚠ a confirmar" retirado dos dois textos da aprovação |
| 2 | Margem baixa em vermelho | Proposta aceita: a partir de 20% (padrão da diretoria) | Nota da tela de margem: "margem abaixo de 20% fica Crítico (padrão da diretoria)", sem "⚠" |
| 3 | Cota de IA estourada | **D-885**: para até o dia 1º e a diretoria pode liberar mais | Textos da cota citam D-885 (já desenhado assim) |
| 4 | Troca temporária | Proposta aceita: volta sozinha no fim das férias | Sem mudança |
| 5 | Barra do celular do gestor | Proposta aceita: Meu dia, Equipe, Aprovações, Alertas, Mais | Sem mudança |
| 6 | Rodapé dos PDFs | Proposta aceita: versão, publicação, geração e página N de M | Sem mudança |

# Núcleo · issue #312 · Forrageiras, parâmetros de manejo e ajuste local (01/12/2026)

> Diário da issue #312 (épico #309, Núcleo · 15 dias, D-910).
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Páginas do Paper:** `09 · Gestão e padrões` (T-602 e Parâmetros de manejo) e `07 · Cliente · Planos, Estoque, Rotina, Documentos` (T-281).
> Base: design system original (página `01 · Design system`), moldura S-01 da diretoria técnica já usada na T-601, spec 0005 (metodologia da planilha) e decisões D-046 a D-048, D-909, D-911 a D-913, D-915, D-916 e D-918.
> Nenhum código, `DESIGN.md`, inventário ou registro de decisões foi alterado.

---

## 1. Pranchetas

| Prancheta (nome no Paper) | Página | Código | Decisões | O que mudou |
|---|---|---|---|---|
| T-602 · Forrageiras · publicado (leitura) · PC | 09 | T-602 | D-913, D-911, D-916, D-046, D-047 | **Alterada.** A grade capim × mês (kg MS/ha por mês, D-100) saiu. Entrou a **tabela por forrageira**: produção potencial (kg MS/ha/ano), diferimento (kg MS/ha), densidade (kg MS/cm), dias de safra, altura de entrada e de saída (cm) e o **suporte calculado** águas · seca (kg PV/ha, só leitura). 7 forrageiras da planilha (braquiarão, decumbens, mombaça, colonião, braquiarão + decumbens, jaraguá, angola). Angola aparece "sem altura", como na planilha. A aba "Dados do capim" foi substituída pelo bloco "Como vira suporte" com a conta do braquiarão: (11.000 − 6.500) ÷ 150 ÷ 5% = 600 nas águas e 6.500 ÷ 215 ÷ 5% = 605 na seca (mesmos números do caso dourado CD-03). Barra do documento "Publicado v4" + "Ver versões" + "Criar rascunho v5". Menu: "Capins e forragem" virou **Forrageiras** e ganhou o subitem **Parâmetros de manejo** |
| T-602 · Forrageiras · editor (rascunho v5) · PC | 09 | T-602 | D-913, D-047 | **Nova.** Mesmo editor da T-601: barra "Rascunho v5 · 4 alterações · baseado na v4 · editando", "Ver versões", "Salvar rascunho" e **Publicar v5** (desligado). Estados: **alterado** (mombaça diferimento • 6.500; angola alturas • 60 / • 30, com o suporte recalculado), **editando** (jaraguá produção com contorno verde, "recalcula ao sair da célula") e **inválido** (angola diferimento 9.500 maior que a produção de 9.000, contorno vermelho e mensagem "Acima da produção (máx. 9.000)"). Linha "+ Nova forrageira", faixa de bloqueio "Publicar v5 fica desligado até corrigir 1 célula inválida" e nota com as regras de validação e o efeito de publicar (D-047) |
| Parâmetros de manejo · editor (rascunho v3) · PC | 09 | T-602 (proposta: novo padrão, ver dúvida 1) | D-916, D-912, D-918, D-915, D-911, D-047 | **Nova**, no modelo da T-601. **Oferta de forragem e consumo** (D-916): OF nas águas 5,0% PV, OF na seca • 5,5% (alterado, "era 5,0 na v2"), consumo 2,5% PV, **mês de início das águas** (outubro) com a faixa águas out → mar / seca abr → set. **Faixas de lotação** (D-912): régua Na meta até 100% · Atenção · Crítico acima, com cor + ícone + palavra, e os dois limites editáveis (100 e 110 % do suporte). **Tamanho máximo de lote** (D-918): bezerros 240, garrotes • 150 (alterado), engorda 80, bezerras 360, novilhas e vacas 180, com faixa de peso e sexo. **Curvas de ganho por grupo** (D-915): boi, garrote, bezerro, desponte e repasse com @/cab/ano, peso de saída e os 12 % mensais com a faixa de épocas; coluna **Soma** com "✓ 100%"; repasse **inválido** ("✕ 99% · falta 1", janeiro alterado para 15); novilha sem curva (linha tracejada "Preencher a partir de Boi"). Painel **Versões** (v3 rascunho, v2 em uso, v1 importada da planilha, comparar duas versões). Faixa de bloqueio do Publicar v3 e nota com as validações |
| T-281 · Ajustes locais · manejo de pastagem (núcleo, D-913/D-916) · PC (recorte) | 07 | T-281 | D-048, D-913, D-916, D-918, D-047 | **Nova** (a T-281 da onda 4B continua ao lado, com o ajuste do PAN). Tabela de ajustes da Fazenda Santa Helena com **Padrão Máxima (com a versão) ao lado do valor da fazenda**, justificativa entre aspas, quem e quando, e situação (Em vigor / Aguardando gestor). Exemplos: OF na seca 5,0 → 6,0% PV (fazenda toda), produção do Pasto 12 · Mombaça 14.000 → 10.500, diferimento do Pasto 03 · Braquiarão 6.500 → 5.000, máximo de garrotes 120 → 200. **Novo ajuste** do Pasto 21 · Decumbens: parâmetro, padrão só leitura (Forrageiras v4 · 4.000), valor da fazenda (3.200 kg MS/ha), **justificativa obrigatória** em estado de erro e "Salvar ajuste" desligado. Painel "O que muda no Pasto 21": suporte águas 600 → 707 e seca 372 → 298 kg PV/ha, com o lote atual passando a 108% (Atenção) |

## 2. Contas usadas nas pranchetas

Todas seguem a spec 0005, seção 3.2, com OF de 5% e 215 dias de seca:

| Forrageira | Produção | Diferimento | Águas = (P − D) ÷ safra ÷ OF | Seca = D ÷ (365 − safra) ÷ OF |
|---|---|---|---|---|
| Braquiarão | 11.000 | 6.500 | 600 | 605 |
| Decumbens | 8.500 | 4.000 | 600 | 372 |
| Mombaça (publicado) | 14.000 | 6.000 | 1.067 | 558 |
| Mombaça (rascunho) | 14.000 | 6.500 | 1.000 | 605 |
| Colonião | 12.000 | 5.500 | 867 | 512 |
| Braquiarão + decumbens | 9.500 | 4.000 | 733 | 372 |
| Jaraguá | 7.500 | 3.500 | 533 | 326 |
| Angola | 9.000 | 3.000 | 800 | 279 |
| Pasto 21 · Decumbens com ajuste local | 8.500 | 3.200 | 707 | 298 |

Curvas: boi, garrote, bezerro e repasse usam a distribuição da planilha (16, 18, 15, 9, 6, 5, 2, 1, 0, 4, 9, 15 = 100%); desponte usa uma curva mais plana (10, 10, 10, 8 × 7, 7, 7 = 100%) só para mostrar que cada grupo tem a sua. Os valores das forrageiras que não estão na planilha (produção e diferimento de decumbens, mombaça, colonião, jaraguá e angola) são **fictícios e plausíveis**; os da planilha são os da seção 4.1 e 4.2 da spec 0005.

## 3. Paridade (D-844)

| Tela/componente atual | Onde foi coberto |
|---|---|
| `features/pastures` (cadastro de pasto com capim) | Não muda nesta issue. Cada pasto continua apontando para a sua forrageira; o valor vem da linha da T-602 e o ajuste por pasto fica na T-281 |
| Planilha "Manejo de Pastagem" (aba Parâmetros Iniciais e colunas de forragem da aba Manejo) | Forrageiras e alturas → T-602; OF, consumo, faixas, tamanho de lote e curvas → Parâmetros de manejo; valores por pasto que fogem do padrão → T-281 |

Nenhuma rota do app atual é substituída por estas pranchetas: os padrões Máxima são área nova.

## 4. Componentes novos

Nenhum componente novo. Usei os da página 01 e os já desenhados na onda 4D e 4B: barra do documento, célula alterada / editando / inválida, número com unidade, seletor de mês, badge de status, régua de faixas (variação da "faixa de semáforo editável" da T-606) e faixa de épocas.

## 5. Conflitos

1. **Dias de safra × mês de início das águas.** A issue pede "dias de safra" por forrageira (T-602) e "mês de início das águas" nos parâmetros de manejo. Na planilha, os dias de safra ficam no pasto e a época vigente é uma chave da fazenda toda ("Defina Manejo"). Desenhei os dois: o mês diz **quando** as águas começam (padrão: outubro) e os dias de safra da forrageira dizem **quanto tempo** duram. Marcado "⚠ a confirmar" (dúvida 2).
2. **Código da tela de parâmetros.** O inventário não tem código para "Parâmetros de manejo". A tela ficou no menu de Padrões, logo abaixo de "Forrageiras", sem código próprio (dúvida 1).
3. **Garrote com peso de saída 300 kg** (curvas de ganho): é o valor da planilha (seção 4.3 da spec 0005). Mantive.
4. **O diário da issue.** A issue fala em atualizar `onda-4-gestao.md`; a tarefa pediu este diário. O `onda-4-gestao.md` e o `onda-4-planos.md` ganharam uma linha apontando para cá.

## 6. Dúvidas para o dono

1. **Onde fica a tela de "Parâmetros de manejo"?** Ela reúne a oferta de capim, o consumo, as faixas verde/amarelo/vermelho, o tamanho máximo de lote e as curvas de ganho. Pode ser uma tela própria dentro de "Padrões Máxima", logo abaixo de "Forrageiras", como desenhei? (Sugestão: sim, com um código novo de tela.)
2. **Quando começam e quanto duram as águas?** Desenhei assim: a fazenda diz o mês em que as águas começam (outubro) e cada capim diz quantos dias de águas tem (braquiarão: 150 dias). O problema: com 150 dias, as águas começadas em 1º de outubro acabam no fim de fevereiro, mas a faixa da tela mostra "águas de outubro a março" (6 meses). Na planilha, quem decide se é águas ou seca é uma chave única para a fazenda toda. Assim está bom, ou prefere só o mês de início e o mês de fim, iguais para todos os capins?
3. **Ajuste local precisa de aprovação do gestor?** Na tela de ajustes, desenhei um ajuste "Aguardando gestor" (lote de 200 garrotes quando o padrão é 120), como já estava na onda anterior. A regra (D-048) só pede justificativa. O ajuste vale na hora, ou um ajuste grande espera o gestor?
4. **Capins sem altura e sem números.** Angola não tem altura de entrada e saída na planilha, e só braquiarão e decumbens têm produção e diferimento conhecidos. A diretoria técnica preenche os outros capins antes do lançamento, ou eles entram como "sem altura" e o consultor ajusta por pasto?
5. **A curva de ganho é uma só para todos?** Na planilha, todos os grupos usam a mesma divisão do ganho no ano (16% em janeiro… 0% em setembro). Desenhei uma curva por grupo (boi, garrote, bezerro, desponte, repasse), como pede a issue. Tudo bem a diretoria poder ter curvas diferentes, por exemplo para desponte?

## 7. O que ficou de fora

- **Celular** dos editores de padrão: são telas de PC (a mesma decisão da onda 4D). A T-281 no celular segue a moldura da onda 4B, sem prancheta nova.
- **Modal de publicar** da T-602 e dos parâmetros: é igual ao da T-601 (recalcula cálculos vivos, planos mantêm a versão, consultores avisados); a nota de cada prancheta descreve o efeito.
- **Efeito no benchmark** do ajuste local (D-048): fora do escopo do épico #309.
- **Estados** carregando, vazio, offline, erro e sem permissão: seguem a prancheta "Estados · Gestão e padrões" da página 09 (editor de padrão offline fica só leitura).

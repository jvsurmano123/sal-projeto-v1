# Núcleo · issue #311 · Pastagem por 2 épocas, revisão da importação e PDF de entrega (01/12/2026)

> Diário do ajuste no Paper para o **Núcleo · 15 dias** (D-910). Épico #306.
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `06 · Cliente · Pastagem` (`p-8-0`), numa **linha nova abaixo das molduras-base** (núcleo em y = 5000; PDF em y = 6700).
> Design system: o **original** (página `01 · Design system`), com a moldura do PC da página 02. Logo: o original (`src/assets/logo.svg`), copiado do menu lateral.
> Base: [spec 0005](../../../specs/0005-metodologia-manejo-pastagem/metodologia.md), [spec 0006](../../../specs/0006-planejamento-alimentar/regra.md), D-909 a D-918, D-099, D-106, D-331, D-724.
> **Status: pronto para revisão do dono.** As pranchetas aprovadas em 01/12 (D-909) **não foram alteradas**: as versões do núcleo ficam embaixo, para comparar.

---

## 1. Pranchetas

| Prancheta (nome no Paper) | Código | Decisões | Nova ou ajustada |
|---|---|---|---|
| T-232 · Carga suporte · 2 épocas · PC · núcleo | T-232, T-290 | D-911, D-912, D-917, D-918, D-099, D-043, D-140 | Ajustada (cópia da T-232 aprovada) |
| T-231 · Pasto · cadastro e ajuste · PC · núcleo (recorte do conteúdo) | T-231 | D-913, D-916, D-917, D-331, D-911 | Ajustada |
| T-230 · Pastos · lista por retiro, sem mapa · PC · núcleo (recorte do conteúdo) | T-230 | D-912, D-917, D-844 | Ajustada |
| T-234 · Planejamento forrageiro · 2 épocas · PC · núcleo (recorte do conteúdo) | T-234, T-290 | D-911, D-915, D-916, D-917, D-106, spec 0006 F-01 a F-06 | Ajustada |
| T-285 · Revisão da importação · PC · núcleo (código proposto) | T-285 (proposto) | D-830, D-831, D-043 | **Nova** |
| T-293 · PDF de entrega do núcleo · 1 capa (A4) | T-293 | D-859, D-724 | **Nova** |
| T-293 · PDF de entrega do núcleo · 2 lotação (A4) | T-293 | D-911, D-912, D-918, D-099 | **Nova** |
| T-293 · PDF de entrega do núcleo · 3 planejamento forrageiro (A4) | T-293 | D-911, D-106, D-915, D-916 | **Nova** |
| T-293 · PDF de entrega do núcleo · 4 PAN (A4) | T-293 | spec 0006 R-02 a R-08 | **Nova** |

"Recorte do conteúdo" = só a área da aba, sem menu e cabeçalho do cliente, que são os mesmos da T-232 (mesmo padrão da página 07).

### O que cada prancheta mostra

- **T-232 Carga suporte (2 épocas).** A alternância "Vivo · mensal × Fechamento" virou **Águas · nov a mar × Seca · abr a out** (D-911). Barra do documento: "Rascunho · Lotação · águas 2026/27 · baseado na v1". Resumo da fazenda: carga ÷ suporte (≈ 93%) com a **régua da faixa D-912** (verde até 100%, amarelo até 110%, vermelho acima) e palavra + ícone; suporte nas águas e na seca em **kg PV/ha e UA/ha**; saldo em cabeças nas duas épocas. Indicadores da fazenda: **% de pastos ocupados dentro do suporte** (79%, meta 90%) e **% de lotes no tamanho máximo** (87%, meta 97%, D-918). Tabela por pasto: AEE, suporte águas e seca, carga, relação com a faixa, saldo e **recomendação do consultor** (D-099). Bebedouro 2 mostra o "≈" do lote sem pesagem (D-043, D-140); Reserva mostra "Vedado até 15/04" fora da conta (D-917). Embaixo: recomendação geral (vai no PDF) e a lista de **lotes acima do máximo** pela categoria.
- **T-231 Pasto.** Cadastro com retiro, **forrageira** do catálogo, área formada e **AEE %** (= ha usados). Suporte nas águas e na seca, carga de hoje e a conta escrita. Tabela **"Produção de capim"**: padrão Máxima da forrageira ao lado do valor do pasto, com "• ajustado" e o **motivo** obrigatório (D-913); OF, consumo e dias de águas vêm da fazenda (D-916). **Vedação** com início, fim previsto, motivo, o efeito na conta ("conta 91 de 150 dias") e as vedações anteriores (D-917, D-331).
- **T-230 Pastos (sem mapa).** Lista agrupada **por retiro**, com o resumo e a faixa de cada retiro; filtros por faixa com contagem; cada pasto com forrageira, área, AEE %, lote e cabeças, faixa (cor + ícone + palavra), saldo e cochos. Seleção e "Excluir selecionados" mantidos (paridade).
- **T-234 Planejamento forrageiro (2 épocas).** Um bloco por época com **oferta × demanda em t MS** e o saldo; na seca, o **déficit** (≈ −2.669 t) com o **equivalente informativo em silagem e hectares** (≈ 8.088 t · ≈ 202 ha, 33% MS e 40 t/ha, D-106) e a decisão do consultor. **Premissas** da versão: OF 5% águas e seca, consumo 2,5% do PV (D-916), início das águas, silagem de referência, pastos na conta. **Peso projetado de cada lote**: curva de ganho escolhida, 1 @ = 30 kg (D-915), mês em que o lote sai da conta; lote sem curva fica com o peso de hoje e, sem pesagem, com o peso de referência "≈" (spec 0006 F-04).
- **T-285 Revisão da importação (nova).** Progresso "Lotes com categoria 18 de 31" e "Pastos com forrageira 22 de 28". Duas tabelas com o **valor do app atual ao lado** (nome do lote, cabeças, peso, sexo, pasto, suplemento; capim escrito à mão) e o campo da Central (categoria e sexo; forrageira do catálogo), com situação ("Revisado · Renata, 01/12", "Falta a categoria", sugestão para mistura de capim). Botão "Concluir revisão · faltam 19" desabilitado até zerar (D-830).
- **T-293 PDF de entrega (novo, A4).** Capa com o **logo original**, título, época, cliente e fazenda, consultora e sumário. Páginas: 1 Lotação (resumo, tabela por pasto com faixa em cor + símbolo + palavra, recomendação), 2 Planejamento forrageiro (épocas, déficit e silagem, premissas, curva por lote, comentário), 3 PAN (categoria × época, kg, sacos e custo do ano). **Rodapé em todas:** versão, data e autor da publicação, data e hora da geração e "Página N de M".

## 2. Números de exemplo (fictícios, conferidos pela spec 0005)

- Suporte das águas = (produção − diferimento) ÷ 150 dias ÷ 5%; seca = diferimento ÷ 215 dias ÷ 5%. Ex.: Mata 2 com 12.000 e 5.000 kg MS/ha → 933 e 465 kg PV/ha.
- UA = 450 kg. Saldo = (suporte − carga) × AEE ÷ peso do lote.
- Fazenda: 4.210 cab × 372 kg em 2.096 ha = 747 kg PV/ha; suporte 801 (águas) e 536 (seca) → 93% e 139%; saldo +303 e −1.190 cab.
- Balanço: oferta = suporte × AEE × 2,5% × dias da época (águas 6.296 t; seca 6.039 t); silagem = déficit ÷ 0,33; hectares = silagem ÷ 40.
- PAN: Mineral M 9.031,0 kg · 366 sacos · R$ 25.286,80; Proteinado P 53.500,0 kg · 1.786 sacos · R$ 155.150,00 (sacos arredondados por suplemento × mês).

## 3. Paridade (D-844)

| Tela/componente atual | O que tem hoje | Onde ficou no núcleo |
|---|---|---|
| `PastureList` | Selecionar todos, Pasto, Retiro, AEE %, Capim, Cabeças, Cap. UA, Cochos | T-230 núcleo: todas as colunas (retiro vira o grupo; "Cap. UA" vira a faixa carga ÷ suporte e o saldo) |
| `PastureFilters` | Retiro e busca "pasto, retiro ou lote" | T-230 núcleo |
| `PasturesPage` | Exclusão em massa | T-230 núcleo ("Excluir selecionados"); o diálogo é o da prancheta de estados aprovada |
| `PastureDetail` | Retiro, área, AEE, espécie de capim, salvar | T-231 núcleo. Os demais campos (aguada, cerca, infestação, cochos, lote) continuam na T-231 aprovada; o núcleo só acrescenta produção, ajuste e vedação |
| `PastureMap` | Mapa | **Fora do núcleo** (épico #306); a T-230 aprovada com mapa continua valendo para depois |

## 4. Componentes novos

1. **Régua da faixa D-912** (verde 100 · amarelo 10 · vermelho) com o ponteiro do valor.
2. **Selo de faixa por pasto**: Dentro · Atenção · Acima · ≈ estimado (tracejado) · Vedado (neutro, cadeado).
3. **Linha padrão × ajuste com motivo** (T-231).
4. **Bloco de época** com barras oferta × demanda (T-234).
5. **Rodapé do PDF** com versão, publicação, geração e página N de M.

## 5. Conflitos e escolhas

1. **Subnavegação do núcleo** mostra só "Pastos · Carga suporte · Planejamento forrageiro": mapa, tratos, ILP e análise ficam fora do núcleo (épico #306). "Mapa e pastos" virou "Pastos".
2. **"Planejamento forrageiro"** em vez de "Planejamento alimentar" para a conta de capim, seguindo a proposta V-01 da spec 0006 (pendente do dono).
3. **Faixas D-912 substituem D-882** (sobrando pasto < 70% sai); "Dentro · 26%" continua verde.
4. **Pasto sem forrageira revisada fica fora da conta de suporte** até a revisão (escolha nossa, para não inventar número, D-043).
5. **T-285** é um código novo proposto (aba Cadastro, ao lado da T-283); o inventário ainda não tem essa tela.
6. Telas do núcleo desenhadas **só no PC** (D-910: consultor no PC). A versão de celular fica para a fase do campo.

## 6. Dúvidas para o dono (linguagem simples)

1. **Nome da tela.** Na aba Pastagem, a conta "sobra ou falta capim nas águas e na seca" pode se chamar **"Planejamento forrageiro"**? E o sal/proteinado de cada categoria continua sendo o **PAN**?
2. **Quando começam as águas?** Desenhamos de **novembro a março** (150 dias) e a seca de abril a outubro. Fica assim como padrão, e cada fazenda pode mudar?
3. **Pasto sem capim definido.** Na importação, um pasto com o capim em branco (ex.: "Grota Funda") fica **fora da conta de suporte** até alguém escolher o capim. Pode ser assim, ou prefere que ele entre com um capim padrão marcado "≈"?
4. **Revisão antes de entrar no núcleo.** A fazenda só entra no núcleo depois de **todos** os lotes terem categoria e todos os pastos terem capim (botão "Concluir revisão" bloqueado até zerar). Concorda, ou aceita entrar com pendências marcadas?
5. **Um PDF com três documentos.** A entrega junta lotação, planejamento forrageiro e PAN. Cada um tem a sua versão (ex.: lotação v2, PAN v1). No rodapé, mostramos **a versão de cada página** ou **uma versão única da entrega**? Desenhamos uma versão única ("Versão 2").
6. **R$ no PDF.** A página do PAN mostra o **custo do ano** (R$ 180 mil no exemplo). O cliente deve ver o custo no PDF, ou só kg e sacos?
7. **Lote grande demais.** Quando um lote passa do tamanho máximo (ex.: 180 bois para um máximo de 80), basta **avisar na lista**, como desenhado, ou o consultor deve escrever uma recomendação obrigatória?

## 7. O que ficou de fora

- Versão de celular das telas do núcleo (D-910).
- Estados (carregando, vazio, offline, erro, sem permissão): seguem a prancheta "Estados e diálogos · aba Pastagem" já aprovada; o vazio próprio do núcleo é a T-285 (fazenda ainda não revisada).
- Mapa, tratos, ILP e análise de pastagens (fora do núcleo, épico #306).
- Módulos de rotação (D-914).

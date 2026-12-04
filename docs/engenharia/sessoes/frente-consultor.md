# Frente consultor · análise técnica do cliente (rebanho, nutrição e rotina)

> Branch: `feat/frente-consultor` · Base: `main` em `b1921c16` (03/12/2026) · Diário atualizado em 04/12/2026.
> Área: `apps/central/src/funcionalidades/consultor`, `cliente-rebanho`, `cliente-nutricao`, leitores de rebanho e nutrição em `apps/central/src/plataforma/supabase/`.
> Regras: [`manual.md`](../../engenharia/manual.md), [ADR 0010](../../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md), `DESIGN.md` e o diário de protótipos. O Paper não foi reconferido tela a tela nesta rodada; as telas não mudaram de desenho, só de fonte de dados (ver "Não validado").

## O que ficou real

As abas de rebanho e nutrição do cliente passaram a ler o banco com o RLS do usuário quando a flag `nucleo` está ligada. A composição continua a mesma: leitor real por tela em `plataforma/supabase/cliente-rebanho/` e `plataforma/supabase/nutricaoDaPagina/`, ligado em `nucleoReal.ts`. Sem a flag, tudo segue no leitor de exemplo e mostra "Dados de exemplo".

- **T-210 Lotes**: lê `lote`, `lote_composicao`, `pasto`, `retiro` e `lote_cocho`; calcula cabeças, UA pela tabela publicada de categorias (D-906), peso médio só de linhas pesadas, última pesagem, suplemento/alvo do cocho e consumo planejado. Quando não há pesagem, mostra "sem pesagem"; quando a UA vem da tabela, mostra "≈ estimado".
- **T-211 Detalhe do lote**: composição por categoria/sexo/era/raça, cochos com suplemento e instrução de 7 dias (peso do saco da configuração da fazenda, padrão 30 kg), GMD de período a partir de duas pesagens do livro de eventos, mortes do lote e linha do tempo dos eventos.
- **T-213 Lotes encerrados**: lê `lote.situacao = 'encerrado'` e o evento `lote_encerrado` para data e motivo. Sem evento, a data/motivo aparecem como "—"; GMD de ciclo fica "na saída".
- **T-214 Cadastro em massa**: pastos ativos com ocupação por lote, nomes de lote em uso, categorias publicadas, raças da fazenda e suplementos ativos.
- **T-215 Históricos**: nascimentos por sexo, mortes, transferências e ajustes de contagem do livro de eventos, com mês, lote, pasto, autor e situação de envio (enviado, reversão pendente, com problema).
- **T-216 Compras e vendas**: calculado dos eventos `compra`, `venda` e `abate` (D-073), com cabeças, peso médio das linhas (ou peso vivo do evento), GTA/romaneio e situação de aprovação. **R$ por arroba, por animal, frete e comissão aparecem como "sem base"** porque o payload do evento não guarda preço (ver dúvidas).
- **T-221 Fechamento de consumo**: cálculo vivo do mês com o PAN publicado. O consumo real usa `distribuicao` × peso do saco do PAN, dividido por cabeças e dias (D-087) e rateado por cabeça entre as categorias do cocho (D-088). O alvo vem de `pan_item`; custo real/planejado usa o custo do suplemento do PAN; R$ só aparece quando o RLS deixa ler custo (D-054). A sugestão de ajuste de fórmula mantém o núcleo por cabeça (D-090) quando alguma categoria sai da tolerância.
- **T-222 Fórmulas**: lê `suplemento`, `formula`, `formula_versao` e `formula_ingrediente`, mostra a versão vigente, versões anteriores, lotes atendidos e se o suplemento está no PAN publicado. Núcleo do catálogo e insumos de estoque são separados pela origem do insumo.

## Tela × situação (04/12/2026)

| Tela | Situação |
|---|---|
| T-210 Lotes | **real** (leitura) |
| T-211 Detalhe do lote | **real** (leitura) |
| T-212 Projeção de rebanho | dados de exemplo: o `central.documento` aceita `projecao_rebanho`, mas não existe tabela de conteúdo nem documento no seed; o `pan_rebanho_planejado` é o rebanho do PAN, não a projeção versionada |
| T-213 Lotes encerrados | **real** (leitura) |
| T-214 Cadastro de lotes em massa | **real** (referências de cadastro; gravação continua simulada) |
| T-215 Históricos do rebanho | **real** (leitura) |
| T-216 Compras e vendas | **real** (leitura; R$ do animal "sem base" no que o evento não guarda) |
| T-220 PAN | **real** (já existia) |
| T-221 Fechamento de consumo | **real** (leitura e cálculo; entrega/PDF continua no fluxo existente do documento) |
| T-222 Fórmulas | **real** (leitura; edição continua simulada) |
| T-223 Dieta planejada | dados de exemplo: não há tabela de sistema/fase de dieta |
| T-224 Confinamento | dados de exemplo: não há tabela de giro/curral de confinamento |
| T-100 a T-113 (exceto T-110), T-120, T-121 | **real** (já existia); T-110 Assistente e T-008 Agentes continuam exemplo atrás de porta, com o selo "Dados de exemplo" (sem serviço de IA) |

As telas de exemplo continuam mostrando o aviso "Dados de exemplo"; as reais deixam de mostrá-lo quando a origem é `real`.

## Permissões e RLS

- Toda leitura nova filtra `fazenda_id` e roda sobre o RLS de `vinculo_fazenda`; a política restritiva do segundo fator da equipe Máxima continua valendo (D-740).
- Teste de integração `apps/central/src/plataforma/supabase/cliente-rebanho/leituraDoRebanho.integracao.test.ts` entra como consultor A e confere:
  - lê lotes, detalhes, históricos, compras, encerrados, cadastro, fechamento e fórmulas da fazenda dele;
  - na fazenda do consultor B recebe listas vazias em lotes, detalhes, fórmulas e fechamento.
- Nenhuma tabela nova foi criada; não houve migration nesta rodada. As leituras usam tabelas que já têm RLS e a política `exige_segundo_fator_da_equipe_maxima`.

## Dúvidas para o dono (adotada a opção mais segura)

1. **Preço de compra/venda/abate**: o evento não tem preço por arroba, frete nem comissão. Hoje a tela mostra "sem base". O preço deve entrar no payload do evento, em uma tabela de negociação ou vir do contrato?
2. **Tolerância do fechamento (D-089)**: não há tabela publicada de tolerância por tipo de suplemento. Adotado ±15% para mineral e ±20% para os demais, como no protótipo; os valores finais precisam virar padrão versionado.
3. **T-212 Projeção**: falta decidir o conteúdo versionado da projeção (D-075/D-076) e como ele conversa com o rebanho planejado do PAN. Até lá a tela fica em exemplo.
4. **T-223 Dieta planejada e T-224 Confinamento**: faltam tabelas de sistema/fase e de giro/curral. Criar tabela sem dado nem editor deixaria a tela vazia; por isso seguem em exemplo.
5. **GMD de ciclo**: só o GMD de período é calculado (duas pesagens). O ciclo precisa da pesagem de entrada ou da composição inicial do lote; adotado "na saída" quando não há base.
6. **Sugestão de ajuste (D-090)**: a proposta aumenta/diminui o núcleo pela razão alvo ÷ real e reescala os demais ingredientes para fechar 100%. O consultor decide; a gravação da nova versão ainda é simulada.
7. **Documento do fechamento**: a tela lê as versões de `documento` tipo `fechamento_consumo`, mas o seed não tem nenhuma. A versão nova é calculada como a próxima; entrega, PDF e leitura do cliente continuam no fluxo existente.
8. **Peso do saco**: usa `configuracao_da_fazenda` (última versão); sem configuração, 30 kg, o mesmo padrão da T-284.

## Não validado

- O Paper não foi reconferido tela a tela nesta rodada. As telas não tiveram mudança visual; a conferência vale para o diário de protótipos + `DESIGN.md`. Registrar como pendência de comparação lado a lado no PR.
- A página do cliente no celular não foi aberta no navegador nesta rodada.
- O seed sintético não tem eventos de rebanho (`nascimento`, `morte`, `pesagem`, `transferencia`, `contagem_ajustada`), nem `distribuicao`, nem lote encerrado. Por isso T-213, T-215, T-216 e o consumo real da T-221 aparecem vazios/zerados no seed; a leitura foi provada por teste de integração e pelos testes de mapeamento com fixtures.
- Não há teste de navegador novo para as telas desta rodada; a varredura existente continua cobrindo as rotas.

## Como repetir os testes

```bash
pnpm install --frozen-lockfile
pnpm exec tsc -b
pnpm exec eslint apps/central/src/plataforma/supabase/cliente-rebanho \
  apps/central/src/plataforma/supabase/nutricaoDaPagina \
  apps/central/src/plataforma/supabase/configuracaoDaFazenda.ts \
  apps/central/src/plataforma/supabase/nucleo/nucleoReal.ts \
  apps/central/src/funcionalidades/cliente-rebanho \
  apps/central/src/funcionalidades/cliente-nutricao \
  apps/central/src/funcionalidades/consultor \
  packages/aplicacao/src/pagina-do-cliente/rebanho.ts --max-warnings=0
cd apps/central && pnpm exec vitest run --maxWorkers=2 \
  src/plataforma/supabase/cliente-rebanho src/plataforma/supabase/nutricaoDaPagina
```

Banco local e teste de autorização:

```bash
CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm banco:subir
CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm banco:testar
CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm banco:semear
CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm -s banco:status -o env \
  | grep -E '^(API_URL|ANON_KEY)=' > /tmp/opencode/env-consultor.txt
cd apps/central && set -a && . /tmp/opencode/env-consultor.txt && set +a \
  && pnpm exec vitest run -c vitest.integracao.config.ts \
  src/plataforma/supabase/cliente-rebanho/leituraDoRebanho.integracao.test.ts
```

Ao terminar: `CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm banco:derrubar`.

## Arquivos principais

- `apps/central/src/plataforma/supabase/cliente-rebanho/{index,consultas,linhas,composicao,lotes,detalhes,historicos,compras,encerrados}.ts`
- `apps/central/src/plataforma/supabase/nutricaoDaPagina/{index,pan,formulas,fechamento,distribuicaoDoFechamento,sugestaoDoFechamento,documentoDoFechamento,datas}.ts`
- `apps/central/src/plataforma/supabase/configuracaoDaFazenda.ts`
- `apps/central/src/plataforma/supabase/nucleo/nucleoReal.ts` (duas linhas de ligação)
- `apps/central/src/funcionalidades/cliente-rebanho/telas/TelaComprasEVendas.tsx` e `componentes/GraficosDeCompras.tsx` (R$ "sem base")
- `packages/aplicacao/src/pagina-do-cliente/rebanho.ts` (preço e peso passam a aceitar `null`)

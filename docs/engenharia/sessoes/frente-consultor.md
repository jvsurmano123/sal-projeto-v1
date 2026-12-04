# Frente consultor · análise técnica do cliente (rebanho, nutrição e rotina)

> Branch: `feat/frente-consultor` · Base: `main` em `b1921c16` (03/12/2026) · Diário atualizado em 04/12/2026.
> Área: `apps/central/src/funcionalidades/consultor`, `cliente-rebanho`, `cliente-nutricao`, leitores e gravadores de rebanho/nutrição em `apps/central/src/plataforma/supabase/` e funções novas em `supabase/functions/`.
> Regras: [`manual.md`](../../engenharia/manual.md), [ADR 0010](../../adr/0010-central-maxima-arquitetura-em-camadas-e-portas.md), `DESIGN.md` e o diário de protótipos. O Paper não foi reconferido tela a tela nesta rodada; as telas não mudaram de desenho, só de fonte de dados (ver "Não validado").

## O que ficou real

Toda a área deixou de usar dado de exemplo. As telas leem o banco `central` com RLS; as gravações novas passam por Edge Function. O leitor de exemplo de rebanho e nutrição foi substituído por leitores vazios reais, e os arquivos de exemplo que só serviam a estas telas foram removidos.

- **T-210 Lotes**: lê `lote`, `lote_composicao`, `pasto`, `retiro` e `lote_cocho`; calcula cabeças, UA pela tabela publicada de categorias (D-906), peso médio só de linhas pesadas, última pesagem, suplemento/alvo do cocho e consumo planejado. Sem pesagem mostra "sem pesagem"; UA estimada mostra "≈".
- **T-211 Detalhe do lote**: composição por categoria/sexo/era/raça, cochos com suplemento e instrução de 7 dias (peso do saco da configuração da fazenda, padrão 30 kg), GMD de período a partir de duas pesagens do livro de eventos, mortes do lote e linha do tempo.
- **T-212 Projeção de rebanho**: lê o documento versionado `projecao_rebanho` (rascunho ou versão publicada). Sem documento, nasce do rebanho planejado do PAN publicado por categoria e mês. Salvar rascunho e publicar usam a Edge Function `salvar-documento-do-cliente` (porta única dos documentos do cliente). **Padrão adotado, a confirmar pelo dono (D-075, D-076):** conteúdo da projeção = categorias e cabeças do `pan_rebanho_planejado`, com os índices sugeridos do protótipo (natalidade 78%, mortalidade de bezerros 3,5%, mortalidade de adultos 1,2%, desmama 76%, descarte 9%) e sem movimentos planejados iniciais.
- **T-213 Lotes encerrados**: lê `lote.situacao = 'encerrado'` e o evento `lote_encerrado` para data e motivo. Sem evento, data/motivo aparecem como "—".
- **T-214 Cadastro em massa**: pastos ativos com ocupação por lote, nomes de lote em uso, categorias publicadas, raças da fazenda e suplementos ativos. A gravação continua fora desta entrega; o estado vazio é real.
- **T-215 Históricos**: nascimentos por sexo, mortes, transferências e ajustes de contagem do livro de eventos, com mês, lote, pasto, autor e situação de envio.
- **T-216 Compras e vendas**: calculado dos eventos `compra`, `venda` e `abate` (D-073), com cabeças, peso médio das linhas ou peso vivo do evento, GTA/romaneio e situação de aprovação. **R$ por arroba, por animal, frete e comissão aparecem como "sem base"**, porque o payload do evento não guarda preço.
- **T-221 Fechamento de consumo**: cálculo vivo do mês com o PAN publicado. Consumo real = `distribuicao` × peso do saco do PAN ÷ cabeças ÷ dias (D-087), rateado por cabeça entre as categorias do cocho (D-088). Alvo vem de `pan_item`; custo real/planejado usa o custo do suplemento do PAN e só aparece quando o RLS deixa ler custo (D-054). A sugestão de ajuste preserva o núcleo por cabeça (D-090). **Tolerância adotada, a confirmar pelo dono:** ±15% para mineral e ±20% para os demais, porque a tabela final de D-089 ainda não existe.
- **T-222 Fórmulas**: lê `suplemento`, `formula`, `formula_versao` e `formula_ingrediente`, mostra a versão vigente, versões anteriores, lotes atendidos e se o suplemento está no PAN publicado. Núcleo do catálogo e insumos de estoque são separados pela origem do insumo.
- **T-223 Dieta planejada**: tabela `dieta_planejada` (conteúdo JSON versionado por fazenda) com RLS. O editor cria/edita sistemas, fases, ingredientes e composição; salvar chama a Edge Function `guardar-dieta-planejada`. Estado vazio: "Nenhum sistema cadastrado".
- **T-224 Confinamento**: tabela `confinamento_giro` com RLS, editor de giro (lote, retiro, currais, entrada/saída, cabeças, pesos, custo de nutrição e operacional, preço da arroba e situação) e gravação pela Edge Function `guardar-giro-de-confinamento`. GMD é calculado das pesagens; estado vazio: "Nenhum giro neste retiro e ano."
- **T-110 Assistente e T-008 Agentes**: sem provedor de IA. A tela mostra "Indisponível: falta configurar o provedor de IA" e não envia nada. **Aguarda decisão do dono** a contratação do provedor; a porta fica pronta para receber o adaptador.

## Tabela de validação

| Tela | Estado | Perfil validado | Evidência |
|---|---|---|---|
| T-210 Lotes | real (leitura) | consultor A; consultora B negada | E2E `consultorReal.spec.ts` + integração `leituraDoRebanho.integracao.test.ts` |
| T-211 Detalhe do lote | real (leitura) | consultor A | E2E: link do primeiro lote abre o detalhe |
| T-212 Projeção | real (leitura + rascunho/publicação) | consultor A; consultora B negada na escrita | E2E: grade do PAN; integração: salvar/publicar e reler |
| T-213 Lotes encerrados | real (leitura) | consultor A | E2E: vazio real do seed |
| T-214 Cadastro em massa | real (leitura) | consultor A | E2E/unitário: referências do banco |
| T-215 Históricos | real (leitura) | consultor A | E2E: período "sem eventos" |
| T-216 Compras e vendas | real (leitura) | consultor A | E2E: "Nenhuma compra ou venda no período" |
| T-220 PAN | real (já existia) | consultor A | fluxo existente do Núcleo |
| T-221 Fechamento | real (leitura + cálculo) | consultor A; consultora B negada | E2E: barra do documento; integração: categorias do PAN |
| T-222 Fórmulas | real (leitura) | consultor A; consultora B negada | E2E: formulário de suplemento; integração |
| T-223 Dieta planejada | real (leitura + gravação) | consultor A grava; consultora B negada | E2E local: cria `QA-CONSULTOR-20261204`, salva e recarrega; integração (Edge Function) |
| T-224 Confinamento | real (leitura + gravação) | consultor A grava; consultora B negada | E2E local: cria giro `QA-CONSULTOR-20261204`, salva e recarrega; integração |
| T-100 a T-113, T-120, T-121 | real (já existia), exceto T-110 | consultor A | suíte existente do consultor |
| T-109 Conhecimento | real: artigo vem do padrão documental tipo `trilha`; sem trilha, vazio real | consultor A | leitor existente |
| T-113 Previsão de núcleo | real: PAN publicado da carteira | consultor A | leitor existente |
| T-110 e T-008 | indisponível: falta provedor de IA | consultor A | E2E: estado real "Indisponível" |

## Validação no banco de teste (04/12/2026)

Rodada no projeto `central-maxima-teste` com `apps/central/.env.local`, Playwright, um worker:

| Tela | Perfil | Resultado no banco de teste |
|---|---|---|
| T-210 Lotes | consultor A | passou: 18 lotes do seed, detalhe do primeiro lote abre |
| T-211 Detalhe do lote | consultor A | passou |
| T-212 Projeção (leitura) | consultor A | passou: grade projetada a partir do PAN publicado |
| T-213 Lotes encerrados | consultor A | passou: "Nenhum lote encerrado." |
| T-214 Cadastro em massa | consultor A | passou: referências do banco |
| T-215 Históricos | consultor A | passou: período "sem eventos" (seed sem eventos de rebanho) |
| T-216 Compras e vendas | consultor A | passou: "Nenhuma compra ou venda no período." |
| T-221 Fechamento | consultor A | passou: barra do documento |
| T-222 Fórmulas | consultor A | passou: formulário de novo suplemento |
| T-110 e T-008 | consultor A | passou: "Indisponível: falta configurar o provedor de IA" |
| T-210 (negativo) | consultora B | passou: "Esta fazenda não está na sua carteira" |

Pendente no banco de teste, porque dependem da faixa de migration nova e da publicação das Edge Functions novas (a main tem 35 funções; estas três são da branch): gravação de T-212, T-223 e T-224. Elas foram validadas no banco local semeado; o coordenador precisa aplicar `20261204050000` a `20261204059999` e publicar `guardar-dieta-planejada`, `guardar-giro-de-confinamento` e republicar `salvar-documento-do-cliente` (agora com `projecao_rebanho`) depois do merge.

## Migrations e funções novas

Faixa real desta frente: **20261204050000 a 20261204059999** (usadas: `20261204050000`, `20261204050100` e `20261204050200`).

- `supabase/migrations/20261204050000_central_projecao_dieta_e_confinamento_do_cliente.sql`
  - tabelas `central.dieta_planejada` e `central.confinamento_giro`, com RLS por vínculo, política restritiva `exige_segundo_fator_da_equipe_maxima`, bloqueio de DELETE, auditoria e índices;
  - `central.salvar_rascunho_do_cliente` e as funções de gravação de dieta e giro;
  - `central.publicar_documento_do_cliente` fica na migration seguinte.
- `supabase/migrations/20261204050100_central_indice_dieta_planejada_autor.sql`: índice da FK do autor da dieta.
- `supabase/migrations/20261204050200_central_publica_documento_do_cliente_direto.sql`: publicação direta da projeção, sem passar pelo CASE do publicador do Núcleo.
- Edge Functions: `salvar-documento-do-cliente` (consolidada, com `projecao_rebanho`), `guardar-dieta-planejada`, `guardar-giro-de-confinamento`.
- Nenhuma migration foi aplicada no banco de teste; o coordenador aplica depois do merge.

## Permissões e RLS

- Toda leitura nova filtra `fazenda_id` e roda sob o RLS de `vinculo_fazenda`; a política do segundo fator da equipe Máxima continua valendo (D-740).
- Leitura e gravação: consultor A lê e grava na Serra Dourada; consultora B recebe lista vazia e as Edge Functions recusam escrita na fazenda da A.
- A autorização das gravações reutiliza as ações `editar_pan` e `publicar_pan` para projeção, dieta e confinamento. **Padrão adotado, a confirmar pelo dono:** não foram criadas ações novas na matriz de D-058/D-715 nesta rodada.

### Porta única `salvar-documento-do-cliente` · tipos por perfil

A gravação de documento do cliente passa por uma só Edge Function. O tipo escolhe a ação da matriz; nada negado antes virou permitido.

| Tipo | Rascunho | Publicação | Quem grava |
|---|---|---|---|
| `plano_tatico` | `editar_pan` | `publicar_pan` | consultor responsável e secundário no rascunho; só o responsável publica |
| `metas` | `editar_pan` | `publicar_pan` | consultor responsável e secundário no rascunho; só o responsável publica |
| `tabela_precos` | `completar_preco_da_entrada` | `completar_preco_da_entrada` | admin, gerente e dono; leitura e consultores negados |
| `projecao_rebanho` | `editar_pan` | `publicar_pan` | consultor responsável e secundário no rascunho; só o responsável publica |

A matriz tipo × perfil é exercitada em `salvarDocumentoDoCliente.test.ts` com consultor responsável, consultor secundário, consultora de outra carteira, admin, leitura e sem sessão. A trava de revisão e a publicação direta da projeção continuam no SQL (`salvar_rascunho_do_cliente` e `publicar_documento_do_cliente`, restritas a `projecao_rebanho`).

## Dúvidas para o dono

1. **T-212 Projeção**: confirmar o conteúdo versionado de D-075/D-076. Adotado o rebanho planejado do PAN + categorias + índices do protótipo; movimentos planejados começam vazios.
2. **Preço de compra/venda/abate (T-216)**: o evento não tem preço por arroba, frete nem comissão; hoje a tela mostra "sem base". O preço deve entrar no payload, numa tabela de negociação ou no contrato?
3. **Tolerância do fechamento (D-089)**: adotado ±15% para mineral e ±20% para os demais; falta a tabela publicada por tipo de suplemento.
4. **T-223/T-224**: foram modelados como conteúdo da fazenda (dieta em JSON versionado e giros normalizados). Confirmar se a dieta deve ser documento versionado como o PAN e se o giro precisa de vínculo formal com o Plano Tático.
5. **Ações de permissão**: projeção, dieta e confinamento usam `editar_pan`/`publicar_pan`. Confirmar se devem ter ações próprias na matriz.
6. **T-110/T-008**: aguarda decisão do dono sobre contratar provedor de IA. Até lá, a tela declara indisponível e não envia dado.

## Não validado

- O Paper não foi reconferido tela a tela nesta rodada. As telas não tiveram mudança visual; a comparação lado a lado fica para o PR.
- A validação no navegador foi feita contra o banco local semeado (`central-frente-consultor`). As telas que dependem das migrations novas (T-223/T-224 e a publicação da T-212) só podem ser repetidas no banco de teste depois que o coordenador aplicar a faixa `20261204050000` a `20261204059999`.
- O seed sintético não tem eventos de rebanho, distribuição nem lote encerrado; por isso T-213/T-215/T-216 e o consumo real da T-221 aparecem vazios/zerados. A leitura e a gravação foram provadas por testes de integração e pelo E2E com registros `QA-CONSULTOR-20261204`.
- A página do cliente no celular não foi aberta no navegador nesta rodada.

## Como repetir os testes

```bash
pnpm install --frozen-lockfile
flock /var/lock/central-pesado.lock pnpm exec tsc -b
flock /var/lock/central-pesado.lock pnpm exec eslint apps/central/src/plataforma/supabase/cliente-rebanho \
  apps/central/src/plataforma/supabase/nutricaoDaPagina \
  apps/central/src/plataforma/exemplo/rebanho.ts \
  apps/central/src/plataforma/exemplo/nutricao.ts \
  apps/central/src/app/composicao.ts apps/central/src/app/comandosDoCliente.ts \
  apps/central/src/funcionalidades/cliente-rebanho apps/central/src/funcionalidades/cliente-nutricao \
  apps/central/src/funcionalidades/consultor \
  supabase/functions/salvar-documento-do-cliente supabase/functions/guardar-dieta-planejada \
  supabase/functions/guardar-giro-de-confinamento supabase/functions/_compartilhado/paraJson.ts --max-warnings=0
cd apps/central && flock /var/lock/central-pesado.lock pnpm exec vitest run --maxWorkers=2 \
  src/plataforma/supabase/cliente-rebanho src/plataforma/supabase/nutricaoDaPagina \
  src/funcionalidades/cliente-rebanho/telas/TelasDeRebanho.test.tsx \
  src/funcionalidades/cliente-nutricao/telas/TelasDeNutricao.test.tsx \
  src/funcionalidades/consultor/telas/Consultor.test.tsx
```

Banco local (só para SQL/tipos; derrube ao terminar) e integração:

```bash
CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm banco:subir
CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm banco:testar
CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm banco:semear
CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm -s banco:status -o env \
  | grep -E '^(API_URL|ANON_KEY)=' > /tmp/opencode/env-consultor.txt
cd apps/central && set -a && . /tmp/opencode/env-consultor.txt && set +a \
  && flock /var/lock/central-pesado.lock pnpm exec vitest run -c vitest.integracao.config.ts \
  src/plataforma/supabase/cliente-rebanho/leituraDoRebanho.integracao.test.ts
```

E2E (um worker; suba o Vite em porta livre e use `reuseExistingServer` no seu config local):

```bash
set -a; . /tmp/opencode/env-consultor.txt; set +a
CENTRAL_PORTA_DESENVOLVIMENTO=5190 flock /var/lock/central-pesado.lock \
  pnpm exec playwright test -c playwright.nucleo.config.ts tests/nucleo/consultorReal.spec.ts --workers=1
```

Ao terminar: `CENTRAL_BANCO_PROJETO=central-frente-consultor CENTRAL_BANCO_DESLOCAMENTO=7100 pnpm banco:derrubar`.

## Arquivos principais

- `apps/central/src/plataforma/supabase/cliente-rebanho/{index,consultas,linhas,composicao,lotes,detalhes,historicos,compras,encerrados,projecao,comandos}.ts`
- `apps/central/src/plataforma/supabase/nutricaoDaPagina/{index,pan,formulas,fechamento,distribuicaoDoFechamento,sugestaoDoFechamento,documentoDoFechamento,dieta,confinamento,datas,tiposDoFechamento}.ts`
- `apps/central/src/plataforma/supabase/configuracaoDaFazenda.ts`
- `apps/central/src/funcionalidades/cliente-rebanho/{telas/TelaProjecao.tsx,dados/useGravacaoDaProjecao.ts,componentes/IndicesDaProjecao.tsx}`
- `apps/central/src/funcionalidades/cliente-nutricao/{telas/TelaDietaPlanejada.tsx,telas/TelaConfinamento.tsx,componentes/EditorDaDieta.tsx,componentes/EditorDoGiro.tsx,componentes/FormularioDoGiro.tsx,componentes/giroDoFormulario.ts,dados/useGravacaoDoGiro.ts}`
- `apps/central/src/funcionalidades/consultor/telas/{TelaAssistente,TelaAgentes}.tsx`
- `apps/central/tests/nucleo/consultorReal.spec.ts`
- `supabase/functions/{salvar-documento-do-cliente,guardar-dieta-planejada,guardar-giro-de-confinamento}/`
- `supabase/migrations/20261204050000_*`, `20261204050100_*`, `20261204050200_*`

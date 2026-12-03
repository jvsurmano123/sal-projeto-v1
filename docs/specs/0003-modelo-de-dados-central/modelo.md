# Modelo de dados integrado · Central Máxima

> Dono: @jvsurmano123 · Desenho: 30/11/2026 · Status: **aprovado como rascunho** (30/11/2026)
> Base: [registro de decisões](../../produto/central-maxima/decisoes-de-produto.md), [ADR 0005](../../adr/0005-central-maxima-reconstrucao-no-monorepo.md) a [ADR 0009](../../adr/0009-central-maxima-modelo-de-acesso.md) e [`GLOSSARY.md`](../../../GLOSSARY.md).
> Este documento descreve **entidades, relações e regras de integridade**. Não é SQL: os nomes de colunas e tipos são indicativos, e as migrations saem dele na construção.
> Decisões novas desta etapa: D-820 a D-829 (seção 13).

---

## 1. Convenções

| Tema | Regra |
|---|---|
| Schema | Tudo da Central fica no schema **`central`**, sem FK para o schema antigo (ADR 0005). |
| Nomes | Tabelas e colunas em **português, snake_case, singular** (`lote`, `evento`, `pasto`), como o vocabulário do glossário. |
| Identificador | `id uuid` gerado no cliente (v7, ordenável), para o celular criar registros offline sem colidir. |
| Dono do dado | Toda tabela com dado de fazenda tem **`fazenda_id`** (e `cliente_id` quando fizer sentido). É a chave do RLS (ADR 0009). |
| Datas de negócio | `date` no **dia da fazenda** (D-730), nunca `timestamptz`. O fuso fica em `fazenda.fuso`. |
| Datas técnicas | `timestamptz` em UTC (`criado_em`, `registrado_em`, `sincronizado_em`). |
| Unidades | Peso em **kg** (`numeric(12,3)`), consumo em **g/cab/dia**, área em **ha** (`numeric(12,4)`), cabeças em `integer`, dinheiro em **R$** (`numeric(14,2)`). Embalagens convertem para a unidade de uso (D-325). |
| Exclusão | **Não há `DELETE` em dado de negócio.** Eventos são anulados (D-709); cadastros são inativados; tudo passa pela auditoria (D-216). |
| Escrita | O app **lê** via RLS, mas **escreve só pelas Edge Functions**, que validam com o núcleo (D-705, D-718). As tabelas negam `insert/update` direto para usuários. |
| Versões de padrão | Todo cálculo guarda as versões de padrão e de regra usadas (D-722). |

## 2. Visão geral

```mermaid
erDiagram
  CLIENTE ||--o{ FAZENDA : possui
  CLIENTE ||--o{ CONTRATO : assina
  FAZENDA ||--o{ RETIRO : tem
  RETIRO ||--o{ PASTO : tem
  RETIRO ||--o{ CURRAL : tem
  PASTO ||--o{ COCHO : tem
  CURRAL ||--o{ COCHO : tem
  FAZENDA ||--o{ LOTE : tem
  LOTE ||--o{ LOTE_COMPOSICAO : "foto atual"
  LOTE ||--o{ LOTE_COCHO : "usa (foto atual)"
  FAZENDA ||--o{ EVENTO : "livro de eventos"
  EVENTO }o--o{ LOTE : afeta
  FAZENDA ||--o{ ESTOQUE_SALDO : "foto atual"
  FAZENDA ||--o{ DOCUMENTO : "planos e produtos"
  DOCUMENTO ||--o{ DOCUMENTO_VERSAO : versiona
  DOCUMENTO_VERSAO ||--o{ ENTREGA : "é entregue"
  USUARIO ||--o{ VINCULO_FAZENDA : "acessa"
  FAZENDA ||--o{ VINCULO_FAZENDA : "é acessada"
  PADRAO_VERSAO ||--o{ CATEGORIA_ANIMAL : define
```

O modelo tem **cinco camadas**:
1. **Organização e acesso:** pessoas, hierarquia da Máxima, vínculos e permissões.
2. **Estrutura:** cliente, fazenda, retiro, pasto, curral, cocho e áreas integradas.
3. **Padrões Máxima versionados:** categorias, forragem, tolerâncias, modelos, catálogos.
4. **Fatos:** livro de eventos + foto atual (rebanho, estoque, consumo).
5. **Planos, entregas e rotina:** documentos versionados, visitas, ações, alertas, leituras pré-calculadas.

---

## 3. Organização e acesso (ADR 0009)

| Entidade | Campos principais | Notas |
|---|---|---|
| `usuario` | id (= `auth.users.id`), nome, telefone, email, tipo (`maxima` \| `fazenda`), 2fa_obrigatorio, ativo | Login por celular (D-314). 2FA obrigatório para tipo `maxima` (D-740). |
| `regiao` | id, nome | Regiões da Máxima. |
| `seguranca.codigo_de_reserva` | usuario_id, resumo (bcrypt), criado_em, usado_em, descartado_em | Os 8 códigos de reserva do segundo fator (T-004, D-740), num schema fora da API. Só as RPCs `central.gerar_codigos_de_reserva` (exige `aal2`) e `central.usar_codigo_de_reserva` tocam na tabela; usar um código desliga o app autenticador perdido para ligar outro. Sem DELETE: o código usado ou trocado fica registrado. |
| `equipe_maxima` | usuario_id, papel (`consultor` \| `gestor` \| `diretoria` \| `diretoria_tecnica`), regiao_id (gestor/consultor), ativo, marcado_para_aprovacao (D-171), capacidade_horas_mes (M6) | Um usuário pode ter mais de um papel (ex.: diretoria + diretoria técnica), uma linha por papel. O gestor tem região; a diretoria e a diretoria técnica, não. `marcado_para_aprovacao` e `capacidade_horas_mes` entram com as funcionalidades que os usam. |
| `atribuicao_cliente` | cliente_id, consultor_id, tipo (`responsavel` \| `secundario`), inicio, fim, temporaria (D-342) | Origem dos vínculos de consultor. Vale do `inicio` até o dia anterior ao `fim`, no dia da fazenda: encerrar hoje é gravar `fim` = hoje. A troca temporária tem sempre `fim`. |
| `usuario_fazenda` | usuario_id, fazenda_id, perfil (`admin` \| `gerente` \| `capataz` \| `vaqueiro` \| `suplementador` \| `leitura`), retiros[] (capataz, D-057), ativo | **Um usuário de fazenda pertence a uma única fazenda** (D-348). O dono do cliente é a exceção: `admin` em todas as fazendas do cliente. |
| `vinculo_fazenda` | usuario_id, fazenda_id, papel_vinculo, origem | **Tabela materializada que o RLS e o núcleo leem** (D-715). É mantida por funções a partir de `usuario_fazenda`, `atribuicao_cliente`, `equipe_maxima` (gestor por região, diretoria global) e `fazenda.regiao_id`. As linhas da equipe Máxima (origem `atribuicao_cliente` e `equipe_maxima`) são recalculadas por `central.recalcular_vinculos_da_equipe_maxima` a cada escrita nessas tabelas e de hora em hora pelo pg_cron, para o início e o fim das atribuições valerem sem ninguém gravar nada. |
| `perfil_permissao` | perfil, acao, permitido, requer_aprovacao | **A matriz padrão D-058 como dado.** |
| `permissao_excecao` | usuario_id, fazenda_id, acao, permitido, definido_por | Só as exceções (D-716). |
| `token_agente` | usuario_id, cliente_oauth, escopos, criado_em, revogado_em | Para o MCP/IA (D-717), na onda 2, mas já previsto. |

**Regra de RLS (leitura):** `fazenda_id in (select fazenda_id from vinculo_fazenda where usuario_id = auth.uid())`. As regras finas (perfil, R$, notas privadas, retiro do capataz) ficam no núcleo, e dados sensíveis (contrato, NPS, margem) ficam em tabelas com RLS próprio por papel.

**Segundo fator da equipe Máxima (D-740, ENG-178, #400):** toda tabela do `central`, menos `equipe_maxima`, e as revisões da importação (`migracao.revisao_categoria_lote`, `migracao.revisao_forrageira_pasto`, `migracao.suplemento_atual_lote`) têm a política **restritiva** `exige_segundo_fator_da_equipe_maxima`, somada às de leitura: quem é da equipe Máxima (`usuario.tipo = 'maxima'` ou com linha em `equipe_maxima`) só lê com sessão `aal2`; usuário da fazenda não muda. A própria linha em `equipe_maxima` continua visível com `aal1`, para o app saber que deve pedir o código do autenticador. A regra mora em `central.exige_segundo_fator(uuid)`, que as Edge Functions também chamam (com `service_role`) antes de gravar. Tabela nova do `central` entra com a mesma política (ENG-084); o teste `central_exige_segundo_fator` recusa a que faltar.

## 4. Estrutura

| Entidade | Campos principais | Notas |
|---|---|---|
| `cliente` | id, nome, cpf_cnpj (único, D-343), tipo_pessoa, provisorio, ativo, aceite_dados_anonimos_em (D-215) | **Parte contratante** (pessoa ou empresa). Cancelado = `ativo=false`, histórico preservado (D-056). `provisorio = true` só no cliente criado pela importação do app atual, que pode ficar sem CPF/CNPJ e tipo de pessoa até o consultor completar (D-833). |
| `cliente_socio` | cliente_id, usuario_id, nome, cpf, principal | **Sócios e familiares donos da operação** (D-827): todos têm perfil `admin` nas fazendas do cliente e veem tudo. |
| `contrato` | cliente_id, inicio, fim, renovacao_automatica, mensalidade, reajuste, arquivo_id, ativo | D-623. RLS: gestor/diretoria; consultor sem valor (D-625), via view. |
| `contrato_fazenda` | contrato_id, fazenda_id, frequencia_visita_dias | D-347. |
| `fazenda` | id, cliente_id, nome, municipio, uf, regiao_id, fuso, sede (ponto), aproveitamento_pastejo (D-103), situacao_implantacao (D-311), ativa | `uf` também define as campanhas obrigatórias (D-132). |
| `retiro` | id, fazenda_id, nome, ativo | Obrigatório; fazenda pequena tem o retiro "Único" (D-820). |
| `pluviometro` | id, fazenda_id, retiro_id (opcional), nome, ponto, ativo | Chuva é lançada por pluviômetro; a fazenda vê a média (D-829). |
| `pasto` | id, retiro_id, fazenda_id, nome, poligono, area_calculada_ha, area_oficial_ha, area_vale (`calculada` \| `oficial`), capim_id, ativo | D-204. A capacidade é calculada (D-097), não guardada aqui. |
| `curral` | id, retiro_id, fazenda_id, sistema_terminacao_id, nome, capacidade_cabecas, ativo | D-064. |
| `sistema_terminacao` | id, fazenda_id, nome, tipo, capacidade_cabecas | Do Plano Tático atual; a capacidade é informada (D-358). |
| `cocho` | id, fazenda_id, pasto_id **ou** curral_id, nome/código, ativo | **Físico, pertence ao local** (D-821). |
| `periodo_vedacao` | pasto_id, inicio, fim, motivo (`vedacao` \| `reforma`) | Sai das contas de oferta e lotação (D-331). |
| `area_integrada` | id, fazenda_id, nome, area_ha, tipo, meses_disponiveis[], producao_kg_ms_ha, ano | ILP (D-104). |

**Implementado no núcleo (#316, migrations `20261201160000` e `20261201160100`).**

- `pasto_parametro` (D-913, spec 0005 §7.4): fazenda_id, pasto_id, forrageira_id (linha da `forrageira` de uma versão publicada, que fixa a versão usada, D-722), aee_fracao (área efetiva, maior que 0 e até 1), os quatro ajustes opcionais sobre o padrão (producao_potencial_kg_ms_ha, diferimento_kg_ms_ha, oferta_forragem_aguas, oferta_forragem_seca), justificativa, autor_id, ativo e criado_em. Qualquer ajuste preenchido exige justificativa não vazia, e justificativa sem ajuste é recusada; diferimento ajustado não passa da produção ajustada. Um parâmetro ativo por pasto; o parâmetro não é editado: a Edge Function inativa o antigo e grava um novo, e o histórico fica (D-216). A Edge Function `ajustar-pasto` (issue 342) grava por `central.guardar_parametros_do_pasto` (só `service_role`): recebe a forrageira pelo código, resolve a linha na última versão publicada, usa a chave do comando como `id` (repetir a chave devolve o `criado_em` já gravado) e inativa a linha ativa anterior na mesma transação. Pasto sem linha ativa é "pasto sem forrageira" (revisão da importação, épico #303). Ele substitui o `capim_id` previsto em `pasto`, e o domínio junta o padrão e o ajuste em `parametrosEfetivosDoPasto` (#327). O ajuste por pasto mora aqui; `padrao_ajuste_fazenda` continua para o ajuste da fazenda inteira.
- `periodo_vedacao` (D-331, D-917): fazenda_id, pasto_id, inicio, fim (obrigatório e maior ou igual ao início), motivo (`vedacao` | `reforma`), evento_id (o evento `vedacao` que o criou, D-707), ativo (falso quando o evento é anulado) e criado_em. A Edge Function `registrar-vedacao` (issue 342) grava por `central.registrar_vedacao_do_pasto` (só `service_role`): a chave do comando é o `id` do evento `vedacao` (dia do fato = início), e repetir a chave não cria outro período (ENG-090).
- As duas tabelas: leitura por `vinculo_fazenda`, escrita só pela Edge Function (`service_role`), sem DELETE (trigger).

**Cadastro de pastos pela Central (migration `20261203100000`, sessão Cliente e planos).**

- `central.guardar_pasto` (só `service_role`), chamada pela Edge Function `guardar-pasto`: cadastra (modo `cadastrar`) ou altera (modo `alterar`) nome, retiro e área oficial. A chave do pasto é gerada no aparelho; repetir a chave com o mesmo conteúdo devolve o `criado_em` já gravado e com outro conteúdo é recusado (ENG-090). Recusa nome repetido entre pastos ativos da fazenda (sem diferença de maiúsculas e espaços) e retiro de outra fazenda (D-820). Grava o autor para a auditoria (D-216).
- `central.inativar_pastos` (só `service_role`), chamada pela Edge Function `inativar-pastos`: inativa vários pastos de uma vez; recusa pasto de outra fazenda e pasto com lote ativo (D-820). Não apaga: o pasto fica com `ativo = false` e o histórico fica.
- `central.ler_suplemento_atual_dos_lotes` (leitura de `authenticated`): o suplemento atual de cada lote vindo da importação do app atual, para a tela do PAN mostrar o "uso atual".
- `central.ler_revisao_da_importacao` (leitura de `authenticated`, `SECURITY DEFINER`; só responde à equipe Máxima da fazenda com o segundo fator cumprido, D-740): o resumo da revisão da importação de uma fazenda (lotes, pastos e pendências), usado na revisão do consultor (D-830).

## 5. Padrões Máxima (versionados, D-046 a D-048)

Cada conjunto de padrões é publicado pela diretoria técnica como uma **versão** (`padrao_versao`: tipo, número, vigente_desde, publicado_por, notas). As tabelas de conteúdo apontam para a versão. Cálculos e planos guardam o `padrao_versao_id` usado (D-722).

**Implementado no núcleo (#314, migrations `20261201140000` a `20261201140200`).** `padrao_versao` tem `tipo` (`categorias`, `forrageiras`, `parametros_manejo`), `numero`, `estado` (`rascunho` → `publicada`), `vigente_desde`, `publicado_por`, `publicado_em` e `notas`. Cada tabela de conteúdo aponta para `(padrao_versao_id, padrao_tipo)`, então uma linha nunca cai numa versão de outro tipo. Versão publicada não muda (D-047): trigger recusa `update` na versão publicada e `insert`/`update` nas linhas dela; corrigir é publicar uma versão nova. A versão 1 vem da lista D-906 e da planilha (spec 0005). Leitura: quem tem vínculo com alguma fazenda ou é da equipe Máxima ativa (`central.pode_ler_padrao_maxima()`); escrita só pela Edge Function (`service_role`).

| Padrão | Entidade(s) | Conteúdo |
|---|---|---|
| Categorias | `categoria_animal` | codigo (estável entre versões), nome, sexo, ua_referencia (só sem pesagem, D-140, D-906), classe_tamanho_lote (D-918), tecnica, ordem. A linha técnica `a_revisar` (sem sexo, UA nem classe, fora das listas) recebe os lotes importados sem categoria. `lote_composicao.categoria_id` e `pan_item.categoria_id` têm FK para cá. Ainda não entraram: pct_pv_consumo_ms por categoria (D-102) e categoria_seguinte_sugerida + idade_meses_sugerida (D-070) |
| Forragem | `forrageira` | tabela por forrageira (D-913, substitui a grade capim × mês da D-100): codigo, sigla, nome, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha (≤ produção), densidade_kg_ms_cm, dias_safra, altura_entrada_cm e altura_saida_cm (juntas ou nenhuma), provisorio, ordem |
| Manejo de pastagem | `parametro_manejo`, `tamanho_maximo_lote`, `curva_ganho` | uma linha por versão com oferta_forragem_aguas e _seca e consumo_pv (frações, D-916), relacao_limite_na_meta e relacao_limite_atencao (D-912), mes_inicio_aguas e silagem_materia_seca + silagem_produtividade_t_ha (spec 0006, F-01 e F-05); tamanho máximo por classe, sexo e faixa de peso (D-918); curva por grupo (B, G, BZO, DP, RP) com ganho_arrobas_ano, peso_saida_kg e as 12 frações mensais, que somam 1 (spec 0005, seção 4.3) |
| Condição de pasto | `fator_condicao` | bom/regular/degradado → fator (D-097) |
| Tolerâncias | `tolerancia_suplemento` | tipo de suplemento → ±% (D-089) |
| Causas de morte | `causa_morte` | lista + "outra" (D-334) |
| Raças | `raca` | lista padrão Máxima + raças próprias da fazenda (`raca.fazenda_id` preenchido), D-835 |
| Sanitário | `modelo_sanitario`, `modelo_sanitario_item`, `campanha_obrigatoria` | por operação; obrigatórias por UF (D-130, D-132) |
| Metas | `indicador`, `indicador_faixa` | núcleo fixo + opcionais; faixas do semáforo (D-151, D-154) |
| Alertas | `alerta_limite` | limites padrão por tipo (D-193) |
| Prazos | `prazo_produto` | calendário de entregas (D-176) |
| Tempo de escritório | `tempo_padrao_entrega` | horas por tipo de entrega (D-639) |
| Saúde | `peso_saude` | pesos de resultados/alertas/rotina/satisfação (D-156, D-643) |
| Roteiro de visita | `roteiro_visita`, `roteiro_item` | checklist (D-182, D-316) |
| Recomendações | `recomendacao_padrao` | área, prioridade, prazo, indicador-alvo, POP (D-628) |
| POPs | `pop` | conteúdo, perfis, lançamento relacionado (D-600 a D-603) |
| Catálogo de insumos | `insumo_catalogo`, `insumo_embalagem` | tipo (núcleo, ingrediente, pastagem, sanidade, dieta), unidade de uso, embalagens com fator, prazo de entrega padrão (D-067, D-325) |

**Ajuste local** (D-048, D-913): `padrao_ajuste_fazenda` (fazenda_id, padrao_versao_id + padrao_tipo da versão de base, pasto_id opcional para o ajuste por pasto, chave, valor, justificativa obrigatória e não vazia, autor_id, afeta_benchmark, ativo, criado_em). Um ajuste ativo por fazenda, padrão, chave e pasto; o ajuste não é editado nem apagado, só inativado. **Implementado na #344**: a Edge Function `ajustar-padrao-fazenda` grava pelo `central.registrar_ajuste_do_padrao_da_fazenda` (só `service_role`), que inativa os ajustes ativos da fazenda inteira (pasto nulo, `parametros_manejo`), grava uma linha por campo ajustado (`oferta_forragem_aguas`, `oferta_forragem_seca`, `consumo_pv`, `mes_inicio_aguas`) apontando para a versão vigente, e audita cada inativação e cada linha nova. O histórico fica nas linhas inativas (D-216). Repetir o mesmo ajuste (mesmos valores e justificativa) não grava de novo e devolve o mesmo instante (ENG-090).

**Rascunho e publicação do padrão** (D-046, D-047; #344): o rascunho de cada tipo de padrão mora em `padrao_rascunho` (tipo único, conteudo jsonb no formato `PadraoDeManejoInformado` de `@central/contratos`, baseado_na, editado_por, editado_em; sem DELETE, conteudo nulo depois de publicado). Publicar é o `central.publicar_padrao_de_manejo` (só `service_role`): numa transação cria a `padrao_versao` seguinte já `publicada`, com `publicado_por`, as linhas de `parametro_manejo`, `tamanho_maximo_lote` (nome, sexo e pesos da classe copiados da versão anterior) e `curva_ganho` (nome do grupo copiado da versão anterior), esvazia o rascunho e audita. A versão anterior não muda (D-047); repetir a publicação do mesmo número devolve a versão já criada. As forrageiras (T-602, issue 411) usam o mesmo rascunho (`tipo = 'forrageiras'`, conteudo no formato `TabelaDeForrageirasInformada`) e publicam por `central.publicar_tabela_de_forrageiras`: cria a versão seguinte com uma linha de `forrageira` por item, na ordem, com altura nula quando a forrageira não tem altura de manejo; a linha continua `provisorio` só se era provisória e os números não mudaram. O `codigo` da forrageira se mantém entre as versões: o `pasto_parametro` aponta para a linha da versão em que foi cadastrado, e o cálculo vivo usa a linha da versão vigente com o mesmo código (D-047); planos publicados guardam o número da versão usada (D-722).

## 6. Rebanho: foto atual

A foto atual é **derivada do livro de eventos** (ADR 0007) e mantida pelo servidor ao aceitar cada evento. Pode ser reconstruída a qualquer momento.

| Entidade | Campos principais | Notas |
|---|---|---|
| `lote` | id, fazenda_id, codigo (ex.: `L-0231`, único na fazenda, D-822), nome, local_tipo (`pasto` \| `curral`), local_id, situacao (`ativo` \| `encerrado`), versao, criado_por_evento_id | `versao` sobe a cada evento aceito: é a base do conflito (D-713). |
| `lote_composicao` | lote_id, categoria_id, sexo, era (mês/ano), era_estimada, raca_id, cabecas, peso_medio_kg, peso_data, peso_estimado | D-061, D-063, D-312, D-835. Uma linha por categoria × sexo × era × raça. Sexo vazio só com a era estimada (lote importado sem sexo nem categoria, D-043). |
| `lote_cocho` | lote_id, cocho_id, suplemento_id, categorias_atendidas[] | **Quais cochos do local o lote usa, com qual suplemento e para quais categorias** (D-065, D-821). Muda por evento `cocho_configurado`. |
| `pasto_ocupacao` | pasto_id, lote_id, desde | Derivado; permite dois lotes no mesmo pasto (D-332). |

## 7. Livro de eventos (ADR 0007)

### 7.1 `evento`
| Campo | Descrição |
|---|---|
| id | uuid gerado no aparelho (também é a **chave de idempotência**) |
| fazenda_id | dono do dado |
| tipo | um dos tipos de 7.3 |
| dia_fato | dia da fazenda em que aconteceu (D-710) |
| registrado_em / sincronizado_em | UTC |
| autor_id, origem | `app_campo` \| `central` \| `visita_consultor` (D-318) \| `api` \| `agente` \| `ia_sugerido` \| `migracao` |
| aparelho_id | para o painel de sincronização (D-733) |
| versoes_conhecidas | `{lote:{id:versao}, estoque:{item:versao}, ...}`, base do conflito (D-713) |
| payload | dados do tipo, validados pelo núcleo (esquema por tipo e versão) |
| payload_versao | versão do esquema do payload |
| situacao | `aceito` \| `em_revisao` (conflito, D-206) \| `aguardando_aprovacao` (D-055) \| `rejeitado` \| `anulado` |
| corrige_evento_id / anula_evento_id | correção e anulação (D-709) |
| regra_versao | versão do núcleo que aplicou o evento |
| arquivos[] | anexos (GTA, romaneio, fotos) |

Índices principais: (fazenda_id, dia_fato), (fazenda_id, tipo, dia_fato), e o lote afetado via `evento_lote(evento_id, lote_id)`.

### 7.2 Fila de revisão e aprovação
- `evento_revisao`: evento_id, motivo (`conflito_versao` \| `invalido_no_servidor`), resolvido_por, resolucao (`aceito` \| `rejeitado` \| `ajustado`), resolvido_em. Quem resolve: admin ou consultor (D-207).
- `evento_aprovacao`: evento_id, aprovado_por, decisao, em. Vale para transferência, compra/venda, abate e ajuste de estoque (D-055, D-058).
- `evento_sugestao_correcao`: evento_id, sugerido_por (consultor ou IA), valor_sugerido, aceito_por (D-337, D-653).

### 7.3 Tipos de evento (v1)

| Tipo | Payload essencial | Efeito na foto atual | Aprovação |
|---|---|---|---|
| `lote_criado` | nome, local, composição inicial | cria lote | — |
| `compra` | lote destino (novo ou existente), linhas (categoria, sexo, era, cabeças, peso), GTA | + cabeças | admin (D-055) |
| `venda` | lote, linhas, peso, GTA | − cabeças | admin |
| `abate` | lote, linhas, cabeças, peso vivo, peso carcaça, rendimento, romaneio (D-074) | − cabeças; @ = carcaça ÷ 15 | admin |
| `transferencia` | lote, destino (pasto/curral), parcial? linhas, novo lote ou fusão (D-330, D-332) | muda local / divide / funde | admin (D-055) |
| `transferencia_fazenda` | lote, fazenda destino do mesmo cliente (D-346) | sai de uma fazenda e entra na outra | admin |
| `nascimento` | lote das mães, machos, fêmeas (D-333) | + bezerro ao pé (era = mês) | — |
| `morte` | lote, linha (categoria/sexo/era), cabeças, causa, foto | − cabeças | — |
| `desmama` | lote origem, linhas, lote destino (D-072) | muda categoria/lote | — |
| `mudanca_categoria` | lote, de → para, cabeças | muda composição | — |
| `pesagem` | lote, linhas com peso médio (D-071) | atualiza peso | — |
| `cocho_configurado` | lote, cocho, suplemento, categorias atendidas | `lote_cocho` | — |
| `distribuicao` | cocho, lote, suplemento, quantidade (sacos/kg), instrução vigente (D-082) | − estoque de produto pronto (FIFO, D-309) | — |
| `batida` | fórmula (versão), quantidade produzida | − ingredientes, + produto pronto | — |
| `estoque_entrada` | insumo, embalagem, quantidade, preço pago (D-323) | + saldo, recalcula custo médio (D-324) | — |
| `estoque_baixa` | insumo, quantidade, destino (`confinamento` \| `trato` \| `sanitario` \| `outro`), período (D-120) | − saldo | — |
| `estoque_ajuste` | insumo, quantidade contada (D-326) | ajusta saldo | admin |
| `aplicacao_sanitaria` | lote, produto, cabeças, item do calendário (D-134, D-354) | − estoque; marca o item | — |
| `trato_executado` | operação do plano, pasto, área feita, quantidade (D-328) | − estoque; marca a operação | — |
| `avaliacao_pasto` | pasto, condição, invasoras (%, tipo), capim, altura, solo exposto, cupim, erosão, cerca, cocho, aguada, fotos (D-095) | última avaliação do pasto | — |
| `chuva` | pluviometro_id, mm (D-096, D-829) | série de chuva por pluviômetro e média da fazenda | — |
| `vedacao` | pasto, início, fim, motivo | `periodo_vedacao` | — |
| `lote_encerrado` | lote (gerado pelo sistema quando as cabeças chegam a zero, D-828) | lote vira `encerrado` | — |
| `contagem_ajustada` | lote, linha, cabeças contadas, motivo (D-836) | corrige cabeças | conforme a matriz (admin/gerente) |
| `correcao` / `anulacao` | evento alvo, novos dados | refaz a foto | conforme o tipo |

Os tipos de evento que entram nos lotes também alimentam a **linha do tempo** (D-604 a D-607), sem tabela extra.

## 8. Nutrição e estoque

| Entidade | Campos principais | Notas |
|---|---|---|
| `insumo_fazenda` | id, fazenda_id, insumo_catalogo_id (ou nulo se próprio), nome, tipo, unidade_uso, estoque_seguranca, prazo_entrega_dias | Itens próprios não somam na carteira (D-067). |
| `suplemento` | id, fazenda_id, nome, tipo (mineral/proteinado/energético/ração), consumo_referencia_g (D-304) | Produto pronto da fazenda. |
| `formula` / `formula_versao` / `formula_ingrediente` | versão com ingredientes (% ou kg por batida), autor, motivo (`ajuste_fechamento` \| `manual`), vigente_desde | A versão nova vale na próxima batida (D-308). Auditoria (D-085). |
| `estoque_saldo` | fazenda_id, item (insumo ou suplemento), quantidade, custo_medio, versao | Foto atual (D-111, D-112). `versao` para conflito. |
| `estoque_camada` | suplemento_id, formula_versao_id, quantidade_restante, produzido_em | **Camadas FIFO do produto pronto** (D-309, D-823): a distribuição consome a camada mais antiga e o núcleo é contado pela versão de cada camada. |
| `preco_cliente` | fazenda_id, insumo, preço, vigente_desde, definido_por | Tabela de preços por cliente, usada no **planejado** (D-114). O real usa o custo médio (D-324). |

**Implementado no núcleo (#317, migrations `20261201161000` a `20261201161300`).** Para o PAN do núcleo (spec 0006) entraram só as tabelas que ele usa, todas com `fazenda_id`, RLS de leitura por vínculo, escrita só pela Edge Function (`service_role`) e sem `DELETE`:

| Entidade | Como ficou |
|---|---|
| `suplemento` | nome, tipo (`mineral`, `proteinado`, `energetico`, `racao`), `consumo_referencia_g` inteiro de 1 a 5.000 (D-304, P-08), ativo. Um nome ativo por fazenda. Tipo e consumo podem ficar vazios só quando vêm da importação sem base no app atual (D-043, #323): o cadastro novo exige os dois no domínio |
| `embalagem` | suplemento, nome ("Saco 25 kg") e `peso_kg` > 0 (D-905). Uma embalagem ativa por suplemento; trocar o saco é inativar e cadastrar outra. Sem embalagem, o PAN mostra "sem peso do saco" (P-07, D-921) |
| `insumo_fazenda` | nome, tipo (`nucleo`, `ingrediente`, `pastagem`, `sanidade`, `dieta`, D-067), `unidade_uso` = `kg` e `custo_kg` em R$/kg com 4 casas (P-04: R$/t do app atual ÷ 1000). Sem custo = nulo, "sem preço" (P-05); R$ 0,00 é recusado. `insumo_catalogo_id`, estoque de segurança e prazo de entrega entram com o catálogo (D-067) |
| `formula` | uma por suplemento (D-084) |
| `formula_versao` | numero, `vigente_desde`, motivo (`manual`, `ajuste_fechamento`, `importacao`), autor (D-085). Não muda depois de gravada: corrigir é a versão seguinte (sem `UPDATE` para ninguém) |
| `formula_ingrediente` | insumo da mesma fazenda e `inclusao` em fração (0 < inclusão ≤ 1); a soma igual a 1 é validada no domínio (ENG-079) |

**Implementado no estoque (issue 271, migration `20261203000100_central_cria_estoque_catalogo_saldo_camadas_e_valores_em_reais_d054_d111_d309`).** Tudo com RLS, a política do segundo fator (ENG-084), escrita só pela Edge Function (`service_role`) e sem `DELETE`:

| Entidade | Como ficou |
|---|---|
| `insumo_catalogo` | catálogo Máxima (D-067, D-068): `codigo` estável, nome, tipo (`nucleo`, `ingrediente`, `pastagem`, `sanidade`, `dieta`), `unidade_uso` = `kg`, `prazo_entrega_dias`. Leitura como os padrões Máxima (`central.pode_ler_padrao_maxima()`) |
| `insumo_embalagem` | embalagem de compra com o peso em `quilos` (D-325): ou do catálogo (`insumo_catalogo_id`) ou própria da fazenda (`fazenda_id` + `insumo_fazenda_id`), nunca os dois. Uma ativa por nome em cada insumo |
| `insumo_fazenda` | ganhou `insumo_catalogo_id` (um ativo por item do catálogo na fazenda), `estoque_seguranca_kg` e `prazo_entrega_dias` |
| `estoque_saldo` | foto atual (D-111, D-112): uma linha por insumo, em `quilos`, ou por suplemento (produto pronto), em `sacos`, nunca negativa, com `versao` que sobe a cada evento aceito (D-713). Sem valores em R$ |
| `estoque_camada` | camadas FIFO do produto pronto (D-309, D-823): suplemento, `formula_versao_id`, `batida_evento_id` (uma camada por batida), `produzida_em`, `sacos_produzidos` e `sacos_restantes` (0 até os produzidos). A distribuição consome pela ordem de `produzida_em` |
| `estoque_custo` | valores do saldo do insumo em R$ (D-324): `quilos_com_preco` e `valor_pago`; o custo médio é `valor_pago ÷ quilos_com_preco`, calculado no domínio |
| `estoque_entrada_preco` | preço pago de cada entrada (`entrada_evento_id`); nulo é o "preço pendente" da entrada do campo (D-870). O preço é completado uma vez, com quem informou e quando; trocar depois é recusado (corrigir é outro evento) |

**Valores em R$ (D-054).** `estoque_custo` e `estoque_entrada_preco` só são lidos por quem `central.ve_valores_em_reais(fazenda_id)`: admin e gerente da fazenda, dono do cliente e equipe Máxima com vínculo. Capataz, vaqueiro, suplementador e leitura leem saldo e camadas, mas não custo nem preço. Por isso o preço pago **não vai no payload** do evento `estoque_entrada` (o livro de eventos é lido por todo vínculo): fica só em `estoque_entrada_preco`. O `custo_kg` de `insumo_fazenda` e de `pan_suplemento` segue a mesma regra: a coluna não tem leitura para o usuário logado, e quem vê R$ lê pelas visões `insumo_custo` e `pan_suplemento_custo` (issue 439).

## 9. Planos e entregas (documento versionado, D-724)

### 9.1 Mecanismo genérico
| Entidade | Campos principais |
|---|---|
| `documento` | id, fazenda_id, tipo, ano ou período, estado (`rascunho` \| `publicado`), versao_publicada_id, travado_por, travado_em, requer_aprovacao |
| `documento_versao` | id, documento_id, numero, estado (`rascunho` \| `em_aprovacao` \| `publicada`), vigente_desde (D-303), publicado_por, publicado_em, padrao_versoes, regra_versao, resumo_impacto (D-302), entrada (jsonb com o que o consultor informou na versão, D-722) |
| `documento_aprovacao` | versao_id, gestor_id, decisao, comentario (D-171) |
| `entrega` | id, versao_id, pdf_arquivo_id, hash, entregue_por, entregue_em, comentario_consultor (D-175), revisao_de_entrega_id (v2, D-172) |
| `entrega_link` | entrega_id, token_hash, expira_em, revogado_em (D-726) |
| `entrega_visualizacao` | entrega_id, usuario_id ou link, em (D-174) |
| `entrega_avaliacao` | entrega_id ou visita_id, nota 1–5, comentario (D-641) |

**Regra no domínio (#334).** `@central/dominio` (`documento-versionado/`) publica o rascunho como versão N + 1 com `vigente_desde` = dia da fazenda recebido de quem chama (D-303), recusa conteúdo que não passa na validação do tipo (ex.: R-09 do PAN) e grava em `padrao_versoes` e `regra_versao` as versões usadas (D-722). Versão publicada não muda; editar abre um rascunho baseado na vN (D-724, D-047). A trava no banco (recusar `update` da versão publicada) não é desta regra.

**Implementado no núcleo (#318, migrations `20261202220000` a `20261202220300`).** A trava fica no banco: trigger recusa `update` em `documento_versao` publicada e `insert`/`update` no conteúdo dela (`pan_item`, `pan_rebanho_planejado`, `pan_suplemento` e as tabelas de carga suporte e de planejamento forrageiro); o mesmo trigger recusa conteúdo pendurado numa versão de documento de outro tipo. Quem publica grava o conteúdo e o resultado no rascunho e só depois muda a versão para `publicada`. `entrega` guarda `documento_versao_id`, `arquivo_caminho` (`<fazenda_id>/<entrega_id>.pdf` no bucket privado `entrega` do Storage, só PDF, até 20 MB), `arquivo_sha256`, `arquivo_bytes`, `entregue_por`, `entregue_em`, `comentario_consultor` e `revisao_de_entrega_id`; a entrega não é editada nem apagada (D-172). O PDF só é lido por quem lê a linha de `entrega`, isto é, por quem tem vínculo com a fazenda. Link sem login (D-726), visualização (D-174) e avaliação ficam para as tarefas de entrega.

**Rascunho e publicação pelo servidor (#343, migration `20261202232000`).** Um rascunho por documento (índice único parcial em `documento_versao`). `documento.revisao` sobe a cada gravação do rascunho ou publicação e serve de concorrência otimista: quem grava manda a revisão que leu e o banco recusa com `40001` se ela mudou. A publicação recusa documento com `requer_aprovacao` (ainda sem fluxo de aprovação) ou travado (`travado_por`) por outra pessoa. O rascunho dos documentos do núcleo guarda **só a entrada** do consultor em `documento_versao.entrada` (jsonb, esquemas `esquemaDaEntrada…` de `@central/contratos`): na lotação, a época e a recomendação; no planejamento forrageiro, as premissas por lote e a recomendação; no PAN, as células e as cabeças planejadas. Nada de linha filha no rascunho, porque o banco não apaga dado de negócio (D-826) e uma célula esvaziada não teria como sair. As linhas filhas (`carga_suporte_recomendacao`, `carga_suporte_resultado`, `planejamento_alimentar_lote`, `planejamento_alimentar_resultado`, `pan_item`, `pan_rebanho_planejado`, `pan_suplemento`) são inseridas **na publicação**, antes de a versão virar `publicada`, numa transação só. As Edge Functions gravam pelas funções `central.salvar_rascunho_de_documento` e `central.publicar_documento` (só `service_role`): elas marcam `central.autor_id` e `central.via = 'api'` para a auditoria (D-216), travam o documento por fazenda e tipo e recusam com `40001` publicar uma versão que não é a próxima (D-724). O resultado publicado é o que o servidor recalculou com o domínio (D-722). Rascunho gravado fora das funções (seed, importação), sem `entrada`, é ignorado pelo servidor até ser salvo de novo pela API; as linhas filhas que ele já tiver ficam na versão.

**Calendário sanitário e tratos pela API (D-353, D-327, migration `20261203110000`).** `salvar_rascunho_de_documento` e `publicar_documento` aceitam `calendario_sanitario` e `tratos`, um documento por ano. A entrada é a lista inteira (`itens` ou `operacoes`); na publicação, `central.gravar_conteudo_do_calendario_sanitario` e `central.gravar_conteudo_dos_tratos` (só `service_role`) inserem as linhas com ids novos (`gen_random_uuid`) e recusam categoria fora do padrão usado ou técnica, produto que não é insumo sanitário ativo da fazenda, produto repetido na categoria × mês, insumo inativo, operação sem pasto e pasto inativo, de outra fazenda, sem área oficial ou com área acima da oficial. O id da operação gerado no aparelho fica só na `entrada`.

### 9.2 Conteúdo por tipo de documento (tabelas filhas da versão)
| Tipo | Conteúdo normalizado |
|---|---|
| `projecao_rebanho` | índices (natalidade, mortalidade por categoria, desmama, descarte), eventos planejados (compra/venda por mês, D-321); resultado mensal por categoria (pré-calculado, D-320) |
| `pan` | `pan_item(categoria_id, mes, suplemento_id \| sem_suplementacao, g_cab_dia)` (D-080, D-301), com `g_cab_dia` inteiro de 1 a 5.000 e FK para `suplemento` (R-01, P-08); `pan_rebanho_planejado(categoria_id, mes, cabecas ≥ 0)` (P-01, R-09); `pan_suplemento(suplemento_id, formula_versao_id, custo_kg, peso_saco_kg)` com o R$/kg e o peso do saco usados na versão, nulos quando "sem preço" ou "sem peso do saco" (R-08, D-722, D-921) |
| `plano_tatico` | entradas planejadas (sistema, data, cabeças, categoria, dias, peso), ligação a lote quando realizada (D-124, D-357) |
| `dieta_planejada` | sistema × fase → kg/cab/dia + composição (D-122) |
| `calendario_sanitario` | `calendario_sanitario_item(categoria_id, mes, produto_id → insumo_fazenda, dose > 0, unidade_dose ml \| g \| dose, obrigatorio)`, um produto por categoria × mês (D-353, D-132); o campo lê pela visão `calendario_sanitario_item_vigente` (itens da versão publicada do documento, D-354, D-724) |
| `tratos` | `trato_operacao(nome, insumo_id → insumo_fazenda, dose_kg_ha > 0, mes)` + `trato_operacao_pasto(pasto_id, area_ha > 0)`, a área usada no planejado fica guardada na versão (D-327, D-099a, D-722); o campo lê pela visão `trato_operacao_vigente` (uma linha por operação × pasto da versão publicada) |
| `planejamento_alimentar` | planejamento forrageiro (balanço de capim, V-01 da spec 0006): `planejamento_alimentar_lote(lote_id, curva_ganho_id \| sem curva, peso_saida_kg só com curva)` com as premissas por lote (F-04), e `planejamento_alimentar_resultado(epoca, oferta_kg_ms, demanda_kg_ms, saldo_kg_ms, origem_peso, silagem_deficit_kg_ms + silagem_toneladas + silagem_hectares só com déficit)` gravado na publicação (D-349 a D-351, D-722) |
| `metas` | `meta(indicador, ano, mes, valor)` (D-152) |
| `fechamento_consumo` | mês, snapshot por categoria e lote, desvios, sugestões de fórmula (D-086 a D-093, D-307) |
| `carga_suporte` | `carga_suporte_recomendacao(pasto_id \| nulo = geral da fazenda, texto)` escrita pelo consultor (D-099), e `carga_suporte_resultado(pasto_id \| nulo = fazenda, epoca, dia_referencia, situacao fazenda/vazio/ocupado/vedado, area_efetiva_ha, cabecas, peso_medio_kg, origem_peso, carga_kg_pv_ha, suporte_kg_pv_ha, relacao_carga_suporte, classificacao dentro_do_suporte/atencao/acima_do_suporte)` gravado na publicação (D-097, D-310, D-722) |
| `relatorio_visita` | visita_id, itens do roteiro, texto, fotos (D-316, D-317) |
| `retrospectiva` | ano, conteúdo gerado + próximos passos (D-630 a D-633) |
| `dossie_credito` | período, seções (D-618 a D-620), sem versão de plano, só entrega |

## 10. Rotina, alertas e apoio

| Entidade | Campos principais | Notas |
|---|---|---|
| `visita` | fazenda_id, consultor_id, agendada_para, avulsa, checkin (hora, ponto), checkout, km_inicial, km_final, fotos_odometro | D-183, D-315, D-635 |
| `despesa` | consultor_id, visita_id, fazenda_id, tipo, valor, recibo_id, situacao (aprovação do gestor) | D-634, D-636, D-637 |
| `acao` | fazenda_id, titulo, area, prioridade, responsavel_id, prazo, situacao, origem_tipo, origem_id, recomendacao_padrao_id, indicador_alvo, concluida_em, validada_por | D-184, D-627, D-629 |
| `acao_comentario` | acao_id, autor, texto | D-184 |
| `alerta` | fazenda_id, tipo, chave (o que o identifica), gravidade, aberto_em, fechado_em, fechamento (`automatico` \| `tratado`), justificativa, acao_id | D-190 a D-193 |
| `notificacao` | usuario_id, tipo, referencia, canais, enviada_em, lida_em | D-195 a D-197 |
| `nota_indicador` | fazenda_id, indicador, periodo, texto, publica | D-165 |
| `nps_resposta` | cliente_id, nota 0–10, comentario, trimestre | D-641, D-642 (só gestor/diretoria) |
| `documento_cofre` | fazenda_id, tipo, arquivo_id, evento_id (opcional), validade | D-614 a D-617 |
| `pop_confirmacao` | pop_id, usuario_id, versao_pop, em | D-603 |
| `trilha_conclusao` | consultor_id, item, em | D-645 |
| `arquivo` | id, storage_path, tipo, tamanho, sha256, ponto (lat/long), tirado_em, origem | Fotos comprimidas no aparelho (D-729) |
| `auditoria` | tabela, registro_id, operacao (`insert` \| `update` \| `delete`), antes, depois, autor_id, via (`app` \| `api` \| `agente` \| `ia` \| `sistema`), em | Triggers nos cadastros e planos (D-216); os eventos já são o próprio histórico. **Criada na #344** (migration `20261202213000`): imutável (trigger recusa UPDATE, DELETE e TRUNCATE até para o dono; `service_role` só tem SELECT e INSERT), leitura só pela equipe Máxima ativa, autor obrigatório fora da via `sistema`. As gravações dos padrões e do ajuste da fazenda já escrevem nela. **Gatilhos da #318** (migration `20261202220400`): `central.auditar_escrita()` grava insert e update (update que não muda nada não gera linha) dos cadastros (usuario, cliente, fazenda, usuario_fazenda, regiao, equipe_maxima, atribuicao_cliente, retiro, pasto, cocho, pasto_parametro, periodo_vedacao, suplemento, embalagem, insumo_fazenda, formula, formula_versao, formula_ingrediente), dos documentos e do conteúdo deles e de `entrega`; o autor e a via vêm de `central.autor_id` e `central.via` da transação (`set_config(..., true)`), e sem eles a via é `sistema` (D-218: o agente grava via `agente` com o usuário como autor). Os padrões e o ajuste da fazenda não têm gatilho porque as RPCs da #344 já gravam a auditoria; lote, composição e cocho do lote também não, porque o livro de eventos é o histórico deles. **Issue 342** (migration `20261202231000`): gatilho também em `migracao.revisao_categoria_lote`, e as funções de gravação do cadastro do núcleo marcam o autor e `via = 'api'` na transação |
| `cache_externo` | servico, chave, valor, obtido_em, expira_em | Previsão do tempo, cotações, rotas (D-720) |

## 11. Leituras pré-calculadas (D-706, D-727)

Atualizadas pela fila quando os dados de origem mudam. Cada linha guarda as versões usadas (D-722).

| Leitura | Granularidade | Usada em |
|---|---|---|
| `indicador_mensal` | fazenda × indicador × mês (× categoria quando couber) | PBC, metas, saúde, benchmark, retrospectiva, dossiê |
| `consumo_mensal` | fazenda × categoria × lote × mês | fechamento, alertas |
| `lotacao_mensal` | pasto × mês | carga suporte, mapa |
| `projecao_insumo_mensal` | fazenda × insumo × mês (quantidade, custo, data limite de compra) | projeção de insumos, alertas de compra |
| `previsao_nucleo_mensal` | núcleo × fazenda × mês | visão de vendas (D-118) |
| `saude_cliente` | cliente/fazenda × dia | carteira (com e sem satisfação, D-643) |
| `indice_execucao` | fazenda × mês | PBC, saúde (D-169) |
| `capacidade_consultor` | consultor × mês | M6 (D-638 a D-640) |

## 12. Pacote offline (ADR 0008)

O que vai para o aparelho de quem usa a fazenda (ou do consultor que a baixou, D-189):
- estrutura da fazenda (retiros, pastos com polígono, currais, cochos, períodos de vedação);
- padrões vigentes necessários no campo (categorias, causas de morte, POPs **não**, porque são só online, D-602);
- foto atual (lotes, composição, lote_cocho, saldos de estoque com versões);
- **livro de eventos completo** da fazenda (D-712, sujeito aos testes de fazenda grande, D-896);
- versões **publicadas e vigentes** de PAN, calendário sanitário, tratos e plano de ação (para instruções e pendências);
- itens que o perfil do usuário pode ver (o núcleo filtra antes de empacotar, ADR 0009).

Fica **fora** do pacote do funcionário: contratos, NPS, preços (exceto para quem vê R$), dados de outras fazendas.

## 13. Decisões desta etapa

| Código | Decisão |
|---|---|
| D-820 | **Retiro obrigatório**: toda fazenda tem pelo menos um retiro (a fazenda pequena tem o retiro "Único"). |
| D-821 | **O cocho é físico e pertence ao pasto ou curral.** O lote, enquanto ocupa o local, define em `lote_cocho` qual suplemento e quais categorias cada cocho atende. Ajusta a leitura de D-065. |
| D-822 | **Lote = nome livre + código curto automático** (ex.: `L-0231`), único na fazenda, usado em busca, voz e documentos. |
| D-823 | **Estoque de produto pronto por suplemento**, com camadas FIFO por versão da fórmula. |
| D-824 | **Schema `central`**, nomes em português snake_case singular, IDs uuid v7 gerados no cliente. |
| D-825 | **Escrita só via Edge Functions**; o RLS libera leitura por vínculo e nega escrita direta. |
| D-826 | **Sem DELETE em dado de negócio**: eventos são anulados e cadastros inativados. |

| D-827 | **Uma fazenda pertence a um único cliente contratante** (pessoa ou empresa), com **um contrato**. Vários sócios ou familiares são **donos** do cliente (`cliente_socio`), com perfil admin, e todos veem tudo. Rebanhos separados de clientes diferentes na mesma fazenda (arrendamento, parceria) **não** são suportados. |
| D-828 | **Lote com zero cabeças encerra sozinho**, com o evento `lote_encerrado` gerado pelo sistema. Continua visível no histórico. |
| D-835 | **Raça entra na composição do lote** (categoria × sexo × era × raça), com lista padrão Máxima + raças próprias da fazenda. |
| D-836 | Novo tipo de evento **`contagem_ajustada`**: corrige o número de cabeças de um lote após uma contagem (equivale ao ajuste de quantidade atual, `lot_ajustes_quantidade`). |
| D-829 | **Chuva por pluviômetro cadastrado** (sede, retiros). A fazenda vê a média dos pluviômetros. |

## 14. Questões resolvidas nesta etapa
1. Fazenda × clientes → D-827 (um contratante, vários sócios donos).
2. Peso por linha de composição (categoria × sexo × era): adotado como proposto.
3. Chuva → D-829 (por pluviômetro).
4. Lote vazio → D-828 (encerra sozinho).

Status do documento: **aprovado pelo dono como rascunho em 30/11/2026**. Os ajustes finos acontecem na construção, registrados como D-xxx.

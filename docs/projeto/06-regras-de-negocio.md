# 06 — Regras de negócio e cálculos

> Regras extraídas do relatório-fonte e do código. Onde há implementação pura, citamos o arquivo para
> o leitor conferir. O contrato banco ↔ app da revisão geral está em
> `docs/correcoes-revisao-geral/CONTRATO.md`.

## 1. Rebanho

- **Um lote ativo por pasto** (`CONTRATO.md` §1.1; índice único `lots_um_ativo_por_pasto`).
- **`animal_count` só muda por RPC**: transferência, morte, nascimento, `ajustar_quantidade_lote`
  (`CONTRATO.md` §1.3; trigger `lots_animal_count_so_por_rpc`). Updates comuns de lote **nunca** enviam
  `animal_count` (`sanitizarUpdateDeLote`, `src/lib/outbox/executores/rebanho.ts:204-221`).
- **Arquivar em vez de apagar**: lote com histórico/animais é arquivado; ao arquivar com animais,
  `animal_count` vai a 0 e o número vai para `animais_ao_arquivar`; desarquivar devolve (`docs/adr/0001`,
  `docs/adr/0003`; `src/entities/lots/arquivamento.ts`).
- **Reconstrução diária do rebanho** (`src/entities/lots/efetivoDoRebanho.ts`): parte do
  `animal_count` de hoje e volta no tempo, desfazendo transferências (e o arquivamento como saída),
  mortes (`death_date`) e nascimentos (`birth_date`).
  - **Regra do dia**: o dia D conta o efetivo da **abertura**; movimento de D só pesa a partir de D+1
    (`efetivoDoRebanho.ts:14-17`). É a **única implementação**, usada por Dashboard, Meta×Realizado,
    PDFs e Excel.
- **Animal-dia** (`diasAnimalDoLote`): soma dos efetivos diários do período.
- **Ajuste de quantidade do lote**: dois itens na outbox (`lote_editar` + `lote_ajustar_quantidade`);
  recusa `AJUSTE_COM_PENDENCIA` se houver lançamento pendente nas cabeças do lote
  (`src/features/herd/services/herdService.ts:158-201`).

## 2. Suplementação (Modo Campo e relatórios)

- **Meta de sacos do lote**: `kg = cabeças × consumo_g_dia × 7 / 1000`; `sacos = ceil(kg / pesoDoSaco)`;
  o peso do saco é **sempre o da fazenda** (nunca chuta 30 kg em campo)
  (`src/features/field/lib/rotaCampo.ts:67-82`).
- **Sacos por entrega**: usa os valores gravados (`cocho_bags_added + reservoir_bags_added`); só para
  registro antigo sem sacos estima por `amount_delivered_kg / pesoDoSaco`
  (`src/features/reports/utils/sacos.ts:19-32`).
- **Kg entregue**: soma de `amount_delivered_kg` (não sacos × peso atual — o peso pode ter mudado).
- **Pastos atendidos**: conta **pastos distintos**, não lotes (`src/features/reports/utils/pastos.ts`).
- **Meta do período (Máxima)**: Σ (g/cab/dia do suplemento × animal-dias) ÷ 1000, com o rebanho **da
  época** (`src/features/reports/utils/metaDoPeriodo.ts`).
- **Desvio por lote**: `(realizado − esperado) / esperado`, em fração
  (`src/features/reports/utils/desvios.ts:73`).
- **Período em dias locais**: `delivery_date` é `timestamptz`; o corte é por dia local
  (America/Sao_Paulo), `de = 00:00 local do primeiro dia` e `ate = 00:00 local do dia seguinte`
  (`src/features/reports/utils/periodo.ts:22-32`).
- **Consumo bomba** (Excel): por pasto com reservatório, `consumo = (saldo anterior + adicionado) −
  saldo antes da próxima`, dividido pelos dias.

## 3. Confinamento e Reposição

- **Um lançamento por (farm, retiro, ano, mês)** (`src/lib/registrosMensais.ts`; UNIQUE no banco;
  `PeriodoOcupadoError`).
- **Médias ponderadas por número de animais**, ignorando campos vazios (não contam como 0)
  (`src/lib/aggregation.ts:33-48`).
- **Reposição — preço médio por animal**: `Σ(animais × peso × R$/kg) ÷ Σ animais` dos lançamentos com
  peso e preço (não é produto de médias — `aggregation.ts:166-176`). `totalPrice = compra + frete +
  comissão`; `pricePerHead = preçoMédioPorAnimal + (frete + comissão) / animais`.
- **Confinamento**: `GDC` histórico usava `carcass_weight × 15` (`aggregation.ts:117`) — ver
  `10-pontos-de-atencao.md`.

## 4. Transferência (regra do servidor)

`docs/correcoes-revisao-geral/CONTRATO.md` §3:

- Destino com **lote ativo** → **soma**.
- Destino **vazio**, tipo `total` e destino **único** → **move** o próprio lote.
- Outros destinos vazios → **cria** lote copiando atributos.
- Origem zerada sem mover → **arquiva**.
- `transferencias.destinos` é enriquecido com `lote_destino_id`, `lote_destino_nome` e `acao`
  (`somado | criado | movido`).

Quando algum destino é de um retiro sob responsabilidade de um capataz, a transferência fica
`aguardando_aprovacao` e precisa ser respondida em `/aprovacoes` (uma rejeição basta para rejeitar).

## 5. Plano tático

`src/features/plano-tatico/lib/planoTatico.ts`:

- **Saída para abate** = data de entrada + `dias`; `data_efetiva` usa a real se `realizada`.
- **Peso de saída previsto** = `peso_entrada_kg + gmd_kg × dias`; **@ por cabeça** = peso / 30.
- **Cronograma mensal**: uma cabeça está em terminação se `entrada ≤ D < saída`; por mês calcula
  `entram`, `saem`, `emTerminacao` e `pico` diário; **alerta de capacidade** se `pico > capacidade`.
- **Limites**: dias 1–1000, cabeças/capacidade 1–1.000.000, datas 2000–2100
  (`src/features/plano-tatico/lib/limites.ts`; CHECKs na migration).

## 6. Outras regras

- **Um bloqueio de pasto por vez**, válido 5 min, por usuário (`0003`, `0039`).
- **Estoque em kg**; unidade padrão `kg`; estoque **nunca negativo**; baixa só por RPC (`0036`, `0044`).
- **Idempotência** em toda escrita offline: o `id` do item da outbox **é** a chave de idempotência
  (ver `03-arquitetura.md` §4).
- **Sessão offline** com prazo de 7/30 dias e tolerância de +1 dia de relógio (`usuarioLocal.ts`).
- **Regra do dia do rebanho** (acima): movimento só conta a partir do dia seguinte.

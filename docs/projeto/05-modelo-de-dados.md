# 05 — Modelo de dados

> Fontes: `supabase/migrations/**`, `supabase/migrations/README.md`,
> `docs/correcoes-revisao-geral/CONTRATO.md`, `docs/arquitetura.md`, `src/types/index.ts`.
>
> ⚠️ **Aviso do próprio repositório** (`supabase/migrations/README.md:5-11,53-65`): o histórico de
> migrations foi **importado de outro projeto e não reconstrói o banco**. A fonte da verdade é o
> `pg_dump --schema-only`. As migrations `0000`…`0048` + `202611*` cobrem as partes versionadas; há
> itens no banco sem arquivo no repo e vice-versa. Ver `10-pontos-de-atencao.md`.

## 1. Visão geral

- Banco: **Postgres gerenciado pelo Supabase**. O app fala por REST/PostgREST e RPC.
- **Tenancy**: 1 usuário ↔ 1 fazenda (`profiles.farm_id`); a fazenda (`farms`) é o limite de dados.
- **Todas** as tabelas de `public` têm **RLS ligado** (`docs/arquitetura.md:83`).
- Os tipos do domínio no front (`src/types/index.ts`, 454 linhas) são **escritos à mão** — não são
  gerados do schema.

## 2. Tabelas

Tabelas criadas/citadas pelas migrations (fora de `auth`, `storage`, `supabase_migrations`):

| Tabela | Origem/evidência | Observações |
|---|---|---|
| `farms` | `0045_farms_settings_admin.sql` (policies); campos em `src/types/index.ts:1-8` | `owner_id`, `name`, `bag_weight_kg`, `vehicle_capacity_kg`; `painel_farm_id` citado em `docs/arquitetura.md` |
| `profiles` | `0035_seguranca_perfis_convites.sql`, `0031` | `farm_id`, `role`, `full_name`, `theme_preference` (`0001`), `painel_profile_id`/`painel_farm_id` |
| `retiros` | policies (`0043`), RPC `excluir_retiro` | `name`, `farm_id` |
| `retiro_capatazes` | `0009`/`0013`/`0014`/`0035` | vínculo `profile_id` ↔ `retiro_id` |
| `pastures` | `0028`, `0032`, `0034` | `retiro_id`, `name`, `geometry` (GeoJSON), `capacity`, + campos agronômicos (`src/types/index.ts:35-59`) |
| `reservoirs` | `0028` (FK de `distributions`) | cochos; `pasture_id`, `capacity_kg` |
| `lots` | `0028`, `0030`, `0033` | `farm_id`, `pasture_id`, `supplement_id`, `animal_count`, `animal_category`, `animal_sex`, `average_weight_kg`, `breed_ids`; arquivamento: `arquivado_em`, `arquivado_por`, `motivo_arquivamento`, `animais_ao_arquivar` |
| `distributions` | `0000`, `0018`, `0021`, `0028` | abastecimento: `lot_id`, `reservoir_id`, `amount_delivered_kg`, `delivery_date`, `delivered_by`, `cocho_quality`, `has_reservoir`, `reservoir_bags_before/added`, `cocho_bags_added`, `notes`, colunas legadas de foto, `latitude`/`longitude` |
| `supplements` | `0036`, `0041` | `farm_id`, `name`, `consumption_g_day`, `animal_category`, validade por mês |
| `supplement_ingredients` | `0036`, `0044` | `unit` (default `kg`), `unit_cost`, `current_stock`, `min_stock`; CHECK `current_stock >= 0` NOT VALID |
| `supplement_formulas` | `0041` | fórmula por suplemento × insumo |
| `supplement_batches` | `0026`, `0036`, `0039`, `0046` | batidas; `idempotency_key` UNIQUE, `autor_id` (`0046`) |
| `supplement_batch_ingredients` | `0026`, `0036` | insumos consumidos por batida |
| `estoque_movimentos` | `0039` | livro-caixa: `tipo` (`entrada|ajuste|batida|estorno`), `quantidade` com sinal, `saldo_apos`, `batch_id`, `created_by` |
| `breeds` | `0034` | raças por fazenda |
| `births` | `0034` | `farm_id`, `lot_id`, `pasture_id`, `birth_date`, `quantity`, `idempotency_key` UNIQUE |
| `birth_details` | `0034` | `birth_id`, `breed_id`, `sex`, `quantity` |
| `mortes` | `0022`, `0027`, `0037` | `farm_id`, `lot_id`, `quantity`, `death_date`, `cause`, `cause_details`, `notes`, `registered_by`, `idempotency_key` UNIQUE, `breed_id`, `sex` |
| `transferencias` | `0002`, `0032` | `pasture_origem_id`, `tipo`, `quantidade_total`, `destinos` (jsonb), `usuario_id`, `usuario_nome`, `status`, `erro_mensagem`, `lote_origem_id`, `lote_origem_nome`, `lote_origem_arquivado`, `reverted_at` (`0012`) |
| `transferencias_aprovacoes` | `0031`, `0032` | `transferencia_id`, `retiro_destino_id`, `capataz_id`, `status`, `resposta_motivo`, `respondido_em/por` |
| `pasture_bloqueios` | `0003` | lock temporário de pasto por usuário (5 min), com trigger de limpeza |
| `pasture_assessments` | `0040`, `0041` (no pacote) | avaliações de pasto (32 colunas citadas em `docs/arquitetura-painel.md`) |
| `confinement_data` | `0040`, `0041` | lançamentos mensais de confinamento |
| `replacement_data` | `0040`, `0041` | lançamentos mensais de reposição |
| `notificacoes` | `0031`, `0035`, `0048` | `usuario_id`, `tipo` (CHECK em `0048`), `titulo`, `mensagem`, `metadados` |
| `convites` | `0035`, `0048` | `farm_id`, `token` (UNIQUE), `role`, `created_by`, `expira_em`, `usado_por/em`, `revogado_em`, `email`, `aceito_email` |
| `lot_ajustes_quantidade` | `0047` | idempotência/versão do ajuste de lote (RLS sem policy; só RPC escreve) |
| `sistemas_terminacao` | `20261127120000_plano_tatico.sql` | `farm_id`, `nome` (único por fazenda, `lower`), `dias_padrao`, `capacidade`, `ativo` |
| `entradas_planejadas` | `20261127120000_plano_tatico.sql` | `farm_id`, `sistema_id`, `retiro_id`, `data_entrada`, `cabecas`, `dias`, `categoria`, `sexo`, `peso_entrada_kg`, `gmd_kg`, `observacao`, `situacao`, `data_entrada_real`, `cabecas_reais`, `criado_por` |
| `sync_logs` | citada em `docs/arquitetura.md:85` | tabela técnica |
| `_supabase_keepalive` | `0015`/`0016`/`0017` | ping de keepalive via pg_cron (sem dados de negócio) |

> As tabelas `plano_contas`, `importacoes_lote`, `despesas`, `despesa_revisoes`, `llm_config`,
> `app_config` **aparecem no histórico do banco mas NÃO existem** em produção; o README manda **não
> recriá-las** (`supabase/migrations/README.md:34-47`).

## 3. Diagrama ER (principais relações)

```mermaid
erDiagram
  farms ||--o{ profiles : "tem membros"
  farms ||--o{ retiros : "tem"
  farms ||--o{ pastures : "tem"
  farms ||--o{ lots : "tem"
  farms ||--o{ supplements : "tem"
  farms ||--o{ breeds : "tem"
  farms ||--o{ convites : "emite"
  farms ||--o{ sistemas_terminacao : "tem"
  farms ||--o{ entradas_planejadas : "planeja"
  retiros ||--o{ pastures : "contém"
  retiros ||--o{ retiro_capatazes : "vincula capataz"
  profiles ||--o{ retiro_capatazes : "é vinculado"
  pastures ||--o{ lots : "hospeda (1 ativo)"
  pastures ||--o{ reservoirs : "tem cochos"
  pastures ||--o{ pasture_assessments : "avaliado em"
  supplements ||--o{ lots : "usado por"
  supplements ||--o{ supplement_formulas : "tem fórmula"
  supplement_ingredients ||--o{ supplement_formulas : "compõe"
  supplement_batches ||--o{ supplement_batch_ingredients : "consome"
  supplement_ingredients ||--o{ supplement_batch_ingredients : "é consumido"
  supplement_batches ||--o{ estoque_movimentos : "gera"
  lots ||--o{ distributions : "recebe abastecimento"
  reservoirs ||--o{ distributions : "onde foi entregue"
  lots ||--o{ mortes : "sofre baixa"
  lots ||--o{ births : "recebe nascimento"
  births ||--o{ birth_details : "detalha raça/sexo"
  breeds ||--o{ birth_details : "raça"
  pastures ||--o{ transferencias : "origem"
  transferencias ||--o{ transferencias_aprovacoes : "exige aprovação"
  retiros ||--o{ transferencias_aprovacoes : "retiro destino"
  profiles ||--o{ transferencias_aprovacoes : "capataz decide"
  sistemas_terminacao ||--o{ entradas_planejadas : "recebe entrada"
```

## 4. Relações e invariantes (constraints/índices)

- **Um lote ativo por pasto**: índice único parcial
  `lots_um_ativo_por_pasto ON lots(pasture_id) WHERE arquivado_em IS NULL AND pasture_id IS NOT NULL`
  (`0033_um_lote_ativo_por_pasto.sql:58-60`).
- `lots.animal_count >= 0` (`0033`); `animais_ao_arquivar >= 0` e CHECK `lots_arquivado_sem_animais`
  (`0030:34-36`).
- `distributions.lot_id` e `mortes.lot_id` → `ON DELETE RESTRICT`; `distributions.reservoir_id` →
  `ON DELETE SET NULL` (`0028:43-55`).
- `supplement_ingredients.current_stock >= 0` (CHECK NOT VALID, `0036:32-33`).
- FKs de `estoque_movimentos` para `farms`, `supplement_ingredients`, `supplement_batches`,
  `profiles` (`0039:236-247`).
- **Chaves de idempotência UNIQUE**: `births.idempotency_key` (`0034`), `mortes.idempotency_key`
  (`0027`), `supplement_batches.idempotency_key` (`0026`), `convites.token` (`0035`).
- `notificacoes.tipo` CHECK (`0048`).
- `entradas_planejadas`: CHECKs de cabeças (1–1.000.000), dias (1–1000), sexo, peso, gmd, situação e
  datas plausíveis (2000–2100), além de "realizada exige data/cabeças reais"
  (`20261127120000_plano_tatico.sql:82-97`).
- Índices relevantes: `idx_mortes_*`, `idx_transferencias_*`, `lots_pasture_ativos_idx` (parcial),
  `estoque_movimentos_*_idx`, `entradas_planejadas_*_idx`, `convites_farm_idx`,
  `sistemas_terminacao_farm_nome_uidx` (único em `farm_id, lower(nome)`).

## 5. RLS e privilégios

- **Todas** as tabelas de `public` têm RLS ligado (`docs/arquitetura.md:83`).
- Migrations que **fecharam a segurança**: `0009`, `0010`, `0013`, `0018`, `0020`, `0023`, `0028`,
  `0035`, `0038` (remove leitura anônima), `0039` (anon sem escrita; `search_path` fixo; funções-guarda
  só respondem sobre o próprio usuário), `0042` (policies `TO public` → `TO authenticated`; REVOKE de
  `get_farm_name`/`listar_mortes`/`get_user_farm_id`/`get_user_role`; `_contexto_privilegiado` só
  service_role), `0043` (remove DELETE direto em `retiros`), `0044` (estoque só por RPC; triggers
  `_proteger_estoque`, `_proteger_estoque_inicial`, `_registrar_estoque_inicial`), `0045` (policies de
  `farms` + `admin` salva configurações), `20261127120000` (RLS do plano tático).
- **`profiles`**: `authenticated` só pode `UPDATE (full_name, theme_preference)`; `INSERT`/`UPDATE`
  diretos revogados; papel e fazenda só por RPC (`0035:31-32`).
- **`farms`**: UPDATE por coluna (`name`, `bag_weight_kg`, `vehicle_capacity_kg`) para o admin da
  própria fazenda (`0045:47-49`).
- **`convites`**: só o admin da fazenda faz SELECT/UPDATE (`revogado_em`) (`0035:59-71`).
- **`estoque_movimentos`**: SELECT da fazenda; escrita só por RPC (`0039:251-258`).
- **`lot_ajustes_quantidade`**: RLS sem policy (só a RPC escreve) (`0047:31-32`).
- **`sistemas_terminacao`/`entradas_planejadas`**: leitura admin/controller/foreman; escrita
  admin/controller; anon nada (`20261127120000`).

## 6. Funções / RPCs

### 6.1 Transferências (`0032`, `0039`)

- `executar_transferencia(p_transferencia_id, p_pasture_origem_id, p_tipo, p_quantidade_total,
  p_destinos jsonb, p_usuario_id, p_usuario_nome, p_farm_id, p_retiro_origem_nome,
  p_pasture_origem_nome, p_retiro_destino_id, p_retiro_destino_nome, p_lote_origem_id)` — idempotente
  por `p_transferencia_id`; autoriza por `auth.uid()`; sem destino com retiro vira
  `aguardando_aprovacao`.
- `_aplicar_transferencia(p_transferencia_id)` — interna; executa a transferência já gravada.
- `responder_aprovacao_transferencia(...)` — decide aprovações; uma rejeição basta; ao aprovar tudo,
  aplica.
- `reverter_transferencia(p_transferencia_id)` — só admin; desfaz conforme o `acao` de cada destino.
- `listar_pastures_disponiveis(p_farm_id)` — pastos para destino; capataz só dos retiros dele.

### 6.2 Lotes / pastos / nascimentos (`0028`, `0030`, `0034`, `0039`, `0047`)

- `excluir_lote(p_lot_id, p_motivo, p_zerar_animais)` — apaga/arquiva; com animais só arquiva com
  confirmação.
- `desarquivar_lote(p_lot_id)` — só admin; recusa se o pasto já tem lote ativo (`PASTO_OCUPADO`).
- `excluir_pastures(p_pasture_ids uuid[])` — recusa pasto com animais/histórico; arquiva lotes
  zerados.
- `excluir_retiro(p_retiro_id)` — só admin; recusa com animais/histórico.
- `ajustar_quantidade_lote(p_lot_id, p_nova_quantidade, p_motivo, p_quantidade_base,
  p_idempotency_key)` — versão da `0047`; confere a contagem lida e é idempotente.
- `registrar_nascimento(p_idempotency_key, p_farm_id, p_pasture_id, p_birth_date, p_details jsonb,
  p_notes)` — soma no lote ativo do pasto ou cria "Bezerros - <pasto>".
- `reverter_nascimento(p_birth_id)` — só admin.

### 6.3 Mortes (`0022`, `0037`)

- `registrar_morte(...)` (10 e 12 parâmetros) — valida fazenda, lote travado, capataz do retiro; grava
  `auth.uid()` em `registered_by`; idempotente por `p_idempotency_key`.
- `reverter_morte(p_morte_id)` — só admin.
- `listar_mortes(p_farm_id)` — só a própria fazenda; o histórico lê do banco local, não desta RPC.

### 6.4 Bloqueio de pasto (`0003`, `0039`)

- `criar_bloqueio_pasture(p_pasture_id, p_usuario_id, p_usuario_nome)` — usa `auth.uid()`; 5 min;
  `PASTURE_BLOQUEADO` se outro.
- `remover_bloqueio_pasture(p_pasture_id, p_usuario_id)`.

### 6.5 Suplementos / estoque (`0026`, `0036`, `0039`, `0044`, `0046`)

- `criar_batida(p_dados jsonb)` — valida fazenda/usuário, ingredientes da fazenda, quantidade > 0,
  agrupa repetidos, trava estoque e grava movimentos; idempotente (`idempotency_key`).
- `excluir_batida(p_batch_id)` — só admin; devolve estoque e registra estorno.
- `registrar_entrada_estoque(p_ingredient_id, p_quantidade, p_observacao)` — admin/controller.
- `ajustar_estoque(p_ingredient_id, p_novo_saldo, p_motivo)` — admin/controller; motivo obrigatório.

### 6.6 Usuários / fazendas (`0035`, `0048`)

- `handle_new_user()` (trigger em `auth.users`) — lê `full_name`, `invite_token`, `farm_name`.
- `criar_fazenda(p_nome)`, `criar_convite(p_role, p_validade_dias, p_email)`,
  `revogar_convite(p_convite_id)`, `aceitar_convite(p_token)`.
- `atualizar_cargo_membro(p_user_id, p_novo_cargo)` — valida cargo; impede fazenda sem admin; apaga
  vínculos de capataz se deixar de ser foreman.
- `remover_membro_equipe(p_user_id)` — desvincula e limpa vínculos de capataz.

### 6.7 Leitura / pacote (`0040`, `0041`, `20261127120000`)

- `pacote_de_campo(p_farm_id)` — retorna todas as tabelas do pacote, filtradas por RLS; `versao: 1`;
  as últimas versões incluem fabricação/estoque e plano tático.
- `get_user_role(uuid)`, `get_user_farm_id(uuid)`, `get_farm_name(uuid)`, `_contexto_privilegiado()` —
  funções-guarda (endurecidas em `0039`/`0042`).
- `_resposta_conflito()` — jsonb padrão para deadlock/serialização.

### 6.8 Triggers de proteção

- `lots_animal_count_so_por_rpc` (`0039`) — recusa UPDATE de `animal_count` vindo do cliente.
- `supplement_ingredients_estoque_so_por_rpc`, `..._estoque_inicial_guarda`, `..._estoque_inicial`
  (`0044`).
- `sistemas_terminacao_consistencia`, `entradas_planejadas_consistencia`,
  `farms_semeia_sistemas_terminacao` (`20261127120000`).
- `trigger_limpar_bloqueios` (`0003`).

## 7. Edge Functions

**Não há Edge Functions no repositório.** `docs/arquitetura.md:24` afirma explicitamente "sem
servidor próprio, sem Edge Functions". O `docs/correcoes-revisao-geral/DEPLOY.md:67` cita apagar uma
Edge Function `create-user` no painel do Supabase (passo manual, fora do repo) — o app **não a usa**.

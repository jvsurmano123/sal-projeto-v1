# Correções da revisão geral (17/11/2026): contrato banco ↔ app

Este documento é a fonte de verdade para quem implementa as correções da branch `fix/correcoes-revisao-geral`.
Ele define o que o banco passa a oferecer (RPCs, colunas, regras) e o que o app deve chamar.

**Regra de ouro:** nada é aplicado no banco de produção. As mudanças de banco ficam só como arquivos em
`supabase/migrations/` (numerados a partir de `0031_`) e são testadas num Postgres local descartável.
O deploy acontece depois do PR ser validado.

---

## 1. Regras de negócio que passam a valer

1. **Um lote ativo por pasto.** Um pasto tem no máximo um lote com `arquivado_em IS NULL`. Isso é garantido por um índice
   único parcial `lots(pasture_id) WHERE arquivado_em IS NULL AND pasture_id IS NOT NULL`.
   - O "lote ativo do pasto" é esse único lote. No front, use o helper `loteAtivoDoPasto(lots, pastureId)`
     (em `src/entities/lots`), que filtra os não arquivados.
   - Um insert ou update que viole a regra retorna o erro Postgres `23505` com o índice `lots_um_ativo_por_pasto`.
     O front mostra: "Este pasto já tem um lote ativo. Transfira ou arquive o lote atual antes."
2. **`animal_count` nunca é negativo** (`CHECK animal_count >= 0`).
3. **A quantidade de animais só muda por RPC.** As RPCs são: transferência, morte, nascimento e ajuste manual (`ajustar_quantidade_lote`).
   Updates comuns de lote (nome, suplemento, categoria etc.) **não** enviam `animal_count`. O insert de lote novo pode enviar.
4. **Transferência preserva o lote.** Detalhes na seção 3.
5. **Papel e fazenda do usuário só mudam por RPC.** O cliente não consegue mais atualizar `profiles.role` nem `profiles.farm_id`.
6. **Estoque de ingredientes em kg.** As quantidades de batida e o estoque usam a mesma unidade. A unidade padrão passa a ser `'kg'`.
   Novas baixas não podem deixar o estoque negativo.

---

## 2. Códigos de retorno

Todas as RPCs novas retornam `jsonb` no formato `{ success: boolean, code: string, message: string, ...extras }`.
A `message` já vem em pt-BR, pronta para mostrar ao usuário.
Códigos comuns: `NAO_AUTENTICADO`, `PERMISSAO_NEGADA`, `NAO_ENCONTRADO`, `DADOS_INVALIDOS`.

---

## 3. Transferências

### 3.1 `executar_transferencia` (assinatura nova; a antiga é removida)

```
executar_transferencia(
  p_transferencia_id uuid,
  p_pasture_origem_id uuid,
  p_tipo text,                    -- 'total' | 'parcial'
  p_quantidade_total integer,
  p_destinos jsonb,               -- ver formato abaixo
  p_usuario_id uuid,              -- ignorado para autorização; o servidor usa auth.uid()
  p_usuario_nome text,
  p_farm_id uuid,
  p_retiro_origem_nome text DEFAULT NULL,
  p_pasture_origem_nome text DEFAULT NULL,
  p_retiro_destino_id uuid DEFAULT NULL,
  p_retiro_destino_nome text DEFAULT NULL,
  p_lote_origem_id uuid DEFAULT NULL   -- NOVO: lote escolhido no app
) RETURNS jsonb
```

**Formato de `p_destinos`** (array):

```json
[{ "pasture_destino_id": "uuid", "pasture_destino_nome": "S 15", "quantidade": 120, "nome_lote": "Recria A" }]
```

- `nome_lote` é opcional. Ele só é usado quando o pasto de destino está vazio. Se vier vazio, vale o nome do lote de origem.
- O servidor enriquece cada destino gravado em `transferencias.destinos` com `lote_destino_id`, `lote_destino_nome`
  e `acao` (`'somado'` | `'criado'` | `'movido'`).

**Como a transferência é executada**, numa função interna compartilhada `_aplicar_transferencia(uuid)`:

1. **Lote de origem.**
   - Se `p_lote_origem_id` vier preenchido, o lote precisa estar ativo, no pasto de origem e na fazenda do usuário.
   - Se não vier, usa o lote ativo do pasto.
   - O lote é travado com `FOR UPDATE` e a quantidade é validada.
2. **Para cada destino:**
   - **Destino com lote ativo:** soma os animais nele (`acao='somado'`).
   - **Destino vazio, transferência `total` com um único destino:** o **próprio lote de origem muda de pasto**
     (`UPDATE lots SET pasture_id = destino`, e `name = nome_lote` se informado; `acao='movido'`).
     O lote mantém id, nome, suplemento, categoria, sexo, peso, raças e histórico.
   - **Outros casos com destino vazio:** cria um lote novo copiando do lote de origem `name` (ou `nome_lote`), `supplement_id`,
     `animal_category`, `animal_sex`, `average_weight_kg`, `breed_ids` e `farm_id` (`acao='criado'`).
     **Nunca mais se cria lote com o nome "Lote Transferido".**
3. **Origem zerada sem ter sido movida:** o lote de origem é **arquivado** com
   `motivo_arquivamento = 'Transferido para <pastos>'`, para não sobrar lote zerado nas listas.
4. **Novas colunas em `transferencias`:** `lote_origem_id uuid`, `lote_origem_nome text` e
   `lote_origem_arquivado boolean DEFAULT false`.

**Retorno:**
- Sucesso imediato: `TRANSFERENCIA_CONCLUIDA`.
- Foi para aprovação: `TRANSFERENCIA_AGUARDANDO_APROVACAO` (com `success: true`, mas **não concluída**).
- Já processada em reenvio offline: `TRANSFERENCIA_JA_PROCESSADA`, agora com `success: true` e `ja_processada: true`.
- Erros: `QUANTIDADE_INSUFICIENTE`, `LOTE_ORIGEM_INVALIDO`, `DESTINOS_NAO_FORNECIDOS`, `DESTINO_IGUAL_ORIGEM`,
  `PERMISSAO_NEGADA` (o papel `supplementer` não transfere).
- Extras sempre que houver: `lote_origem_id` e `status` (`'concluida'` | `'aguardando_aprovacao'`).

### 3.2 `responder_aprovacao_transferencia` (mesma assinatura)

- Quem pode responder: o `capataz_id` da aprovação, um capataz do retiro de destino, ou admin/controller da mesma fazenda.
  A checagem usa `auth.uid()`; o valor de `p_respondido_por` não é usado para autorizar.
- Se todos aprovarem, executa `_aplicar_transferencia` com as mesmas regras do item 3.1.
  Antes disso, trava o lote de origem e **revalida a quantidade**. Se não houver animais suficientes, a transferência vira `falha`
  com `erro_mensagem`, o solicitante é notificado, e a RPC retorna `{ success:false, code:'QUANTIDADE_INSUFICIENTE' }`.
- `p_destinos_alocados` pode trazer `nome_lote` por destino, no mesmo formato do item 3.1.

### 3.3 `reverter_transferencia` (mesma assinatura)

Desfaz a transferência conforme a `acao` registrada em cada destino:

| Ação no destino | Como desfaz |
|---|---|
| `somado` | Subtrai do lote de destino. |
| `criado` | Subtrai. Se o lote ficar com 0 animais e só tiver histórico desta transferência, ele é arquivado. |
| `movido` | Volta o lote para o pasto de origem. Falha com `PASTO_ORIGEM_OCUPADO` se a origem tiver ganho outro lote ativo. |

Se a origem foi arquivada pela transferência (`lote_origem_arquivado`), o lote é desarquivado e recebe os animais de volta.

### 3.4 `listar_pastures_disponiveis(p_farm_id uuid)`

Ganha a coluna `lote_nome text`, com o nome do lote ativo. As colunas atuais continuam iguais.
`lote_tipo_animal` passa a trazer `animal_category`, ou o nome do lote se a categoria for nula.

---

## 4. Lotes, pastos, nascimentos e mortes

| RPC | O que faz | Códigos |
|---|---|---|
| `ajustar_quantidade_lote(p_lot_id uuid, p_nova_quantidade int, p_motivo text)` | Ajuste manual da contagem. Só admin ou capataz do retiro. Não aceita lote arquivado. | `QUANTIDADE_AJUSTADA`, `LOTE_ARQUIVADO`, `PERMISSAO_NEGADA`, `DADOS_INVALIDOS` |
| `excluir_pastures(p_pasture_ids uuid[])` | Recusa tudo se algum pasto tiver lote ativo com animais (lista os nomes em `pastos_com_animais`). Lotes ativos com 0 animais são arquivados. Depois apaga cochos e pastos. Só admin, ou capataz dos retiros envolvidos. | `PASTOS_EXCLUIDOS`, `PASTO_COM_ANIMAIS`, `PERMISSAO_NEGADA` |
| `registrar_nascimento(p_idempotency_key text, p_farm_id uuid, p_pasture_id uuid, p_birth_date date, p_details jsonb, p_notes text DEFAULT NULL)` | `p_details = [{breed_id, sex:'macho'\|'femea', quantity}]`. Soma no **lote ativo do pasto** e junta as raças em `breed_ids`. Se o pasto não tiver lote ativo, cria `'Bezerros - <pasto>'` com `animal_category='bezerro'`. Grava `births` e `birth_details` na mesma transação. É idempotente pela `p_idempotency_key` (nova coluna única `births.idempotency_key`). | `NASCIMENTO_REGISTRADO` (+`birth_id`, `lot_id`), `IDEMPOTENT`, `DADOS_INVALIDOS` |
| `reverter_nascimento(p_birth_id uuid)` | Só admin. Subtrai do lote (falha se não houver animais suficientes ou se o lote estiver arquivado) e apaga o nascimento. | `NASCIMENTO_REVERTIDO`, `QUANTIDADE_INSUFICIENTE`, `LOTE_ARQUIVADO` |
| `desarquivar_lote(p_lot_id)` | Mesma assinatura. Agora recusa se o pasto já tiver outro lote ativo. | novo: `PASTO_OCUPADO` |
| `registrar_morte(...)` | Sem mudança de assinatura. O front deve **reaproveitar a mesma `idempotency_key`** nas novas tentativas e tratar `success:false`. | — |

---

## 5. Usuários, fazendas e convites

- **Privilégios de `profiles`:** o cliente (`authenticated`) só pode dar UPDATE em `full_name` e `theme_preference`.
  O INSERT direto do cliente também é revogado; o trigger cria o perfil.
- **`handle_new_user`** (trigger em `auth.users`) lê `raw_user_meta_data`:
  - `full_name` vai para o perfil;
  - se houver `invite_token` válido, o usuário entra na fazenda do convite, com o papel do convite;
  - senão, se houver `farm_name`, cria a fazenda e o usuário vira `admin` dela;
  - senão, o perfil fica sem fazenda, com `role = 'cowboy'` (antes era `admin`).
- **Tabela `convites`:** `id`, `farm_id`, `token` (único, aleatório), `role`, `created_by`, `created_at`, `expira_em`,
  `usado_por`, `usado_em`, `revogado_em`. A RLS permite que só o admin da fazenda veja e revogue.

| RPC | O que faz | Códigos |
|---|---|---|
| `criar_fazenda(p_nome text)` | Só para quem ainda não tem fazenda. Cria a fazenda e torna o usuário admin dela. | `FAZENDA_CRIADA` (+`farm_id`), `JA_TEM_FAZENDA` |
| `criar_convite(p_role text DEFAULT 'cowboy', p_validade_dias int DEFAULT 7)` | Só admin. Cria um convite para a fazenda do admin. | `CONVITE_CRIADO` (+`token`, `expira_em`) |
| `revogar_convite(p_convite_id uuid)` | Só admin. | `CONVITE_REVOGADO` |
| `aceitar_convite(p_token text)` | Só para quem está sem fazenda. Valida o token (não usado, não expirado, não revogado), vincula o usuário à fazenda com o papel do convite e marca o convite como usado. | `CONVITE_ACEITO` (+`farm_id`, `role`), `CONVITE_INVALIDO`, `JA_TEM_FAZENDA` |
| `atualizar_cargo_membro` | Passa a validar o cargo contra a lista permitida. | — |
| `remover_membro_equipe` | Passa a apagar também os vínculos em `retiro_capatazes`. | — |

- **Link de convite no front:** `/convite/<token>`. O formato antigo, com o id da fazenda, deixa de funcionar.

---

## 6. Suplementos e estoque

| RPC | O que faz | Códigos |
|---|---|---|
| `criar_batida(p_dados jsonb)` | Mesmo formato de entrada, com regras novas: `farm_id` e `created_by` precisam ser os do usuário logado; o suplemento e os ingredientes precisam ser da fazenda; cada `quantity_used` precisa ser maior que 0; ingredientes repetidos são somados; o estoque é travado com `FOR UPDATE` antes de validar. | — |
| `excluir_batida(p_batch_id uuid)` | Só admin. Devolve ao estoque o que a batida consumiu e apaga a batida. | `BATIDA_EXCLUIDA` |

- `supplement_ingredients`: recebe `CHECK (current_stock >= 0) NOT VALID`, que não valida as linhas antigas e bloqueia as novas.
  A unidade padrão passa a ser `'kg'`.

---

## 7. Segurança e leitura anônima

- A policy `System insert notificacoes` (`WITH CHECK true`) é removida. Só as RPCs inserem notificações.
- A policy de admin em `retiro_capatazes` passa a exigir que o retiro seja da fazenda do admin.
- **Migração separada** (`0038_remover_leitura_anonima.sql`, aplicada junto com a `0039`): remove as policies `*_anon_select` (`USING true`).
  É preciso **validar antes** se o Painel externo depende delas.
- **Fica fora do repositório:** apagar a Edge Function `create-user` no painel do Supabase. O app não usa essa função.
  Esse passo manual está descrito no PR.

---

## 8. Divisão do trabalho (branches temporárias, juntadas na `fix/correcoes-revisao-geral`)

| Frente | Escopo |
|---|---|
| Banco | `supabase/migrations/0031..0038`, `supabase/tests/*.sql` e testes num Postgres local |
| Transferência (front) | `src/features/transfers/**`, `src/features/transfer-history/**`, `src/services/transferService.ts`, `src/services/TransferSync.ts`, `src/hooks/useTransferWizard.ts` e tipos de transferência |
| Campo e sync | `src/features/field/**`, `src/lib/SyncEngine.ts`, `src/lib/CacheEngine.ts`, `src/services/DistributionSync.ts`, `src/sw.ts`, pré-cache e os handlers `online` do `App.tsx` |
| Rebanho e pastos | `src/features/herd/**`, `src/features/mortality/**`, `src/features/pastures/**`, `src/components/pastures/**` e `src/entities/lots` (helper) |
| Auth, usuários e estoque | `src/features/auth/**`, `src/features/users/**`, `src/features/settings/**`, `src/features/supplements/**`, `src/features/reports/**`, `src/features/dashboard/**`, as rotas e o logout no `App.tsx`/`AppLayout.tsx` e `src/lib/offlineQueue.ts` |
| Limpeza | Remover código morto e dependências sem uso, configurar o vitest e tirar o `.env` do git. Feita por último. |

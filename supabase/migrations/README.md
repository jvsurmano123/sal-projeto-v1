# Migrations do Supabase: leia antes de confiar neste diretório

Verificado em 18/11/2026 contra o projeto de produção (`vyqhrmmhimrrmdufnzdn`) por consultas somente leitura (`list_migrations`, `to_regclass`, `information_schema`). Origem: issue #48.

## Aviso principal

O histórico de migrations do banco (`list_migrations`, tabela `supabase_migrations.schema_migrations`) **foi importado/copiado de outro projeto e diverge deste diretório**. Portanto:

- "Está em `list_migrations`" **não prova** que o objeto existe no banco.
- "Existe um arquivo aqui" **não prova** que foi aplicado em produção.
- **A fonte da verdade do esquema é o próprio banco**, extraído com `pg_dump --schema-only` (ver "Como reconstruir").

A numeração dos arquivos (`0000`…`0046` em `main`) é do repo; as versões do banco são timestamps (`2026MMDDhhmmss`) e os nomes nem sempre coincidem. O número `0029` não está neste diretório: ele está **reservado** à migração `0029_fechar_acesso_anonimo.sql` (e ao ADR 0002) da branch local `fix/fechar-acesso-anonimo`, que **não foi publicada nem aplicada**. Os números `0042` a `0046` foram integrados em `main` (PR #91) e aplicados em produção em 18/11/2026 (versões `20261118182318` a `20261118182416`, mesmos nomes dos arquivos).

## Exceções documentadas

### 1. Arquivos do repo ausentes no histórico do banco

| Arquivo | Situação no banco |
|---|---|
| `0021_add_notes_to_distributions.sql` | Não consta em `list_migrations`, **mas o efeito existe**: `distributions.notes` (text) está presente em produção. O arquivo cobre a coluna (`ADD COLUMN IF NOT EXISTS notes text` + `COMMENT`), então um ambiente novo criado do repo também a terá. É seguro e idempotente. |
| `0031_baseline_funcoes_producao.sql` | Não consta em `list_migrations`. É um baseline das funções de produção; as funções existem no banco. Idempotente. |

Observação: várias migrations do repo constam no histórico com nome diferente (por exemplo `0000`…`0014` correspondem a `create_transferencias_table`, `rpc_*`, `fix_*` etc.). Isso é esperado e não é exceção.

### 2. Itens do histórico do banco sem arquivo no repo

| Versão no histórico | Nome | Observação |
|---|---|---|
| `20261117142345` | `backup_20261117_antes_correcoes` | Criou os schemas `backup_20261117` e `backup_agrochapada_20261117` (cópias integrais, com dados pessoais, sem RLS). **Não está versionada de propósito.** `0032a_preparacao_dados_producao.sql` apenas cita o schema. Remoção: migration `20261123182034_remove_schemas_backup.sql` (hotfix #48, design 0001 §1; sem cópia externa, por decisão do dono), aplicada só na release R1, depois do merge do Aprovador e da escalada ao dono (manual 10). Ela substitui o antigo runbook `supabase/operacoes/remover_backups_20261117.sql`, que fica obsoleto e é removido num PR à parte da #125. |

Há ainda dezenas de versões do histórico anteriores a 2026-06 (`initial_schema`, `add_fazendas_table`, `fix_*`, `supplement_*`, `confinement_*`, `pasture_*`, `births`/`breeds` etc.) sem arquivo correspondente neste diretório. Seus efeitos, quando reais, estão no banco e são capturados pelo `pg_dump`.

### 3. Migrations do histórico que registram objetos inexistentes no banco

`to_regclass('public.<nome>')` devolveu `NULL` em produção para todos:

| Objeto | Migration no histórico |
|---|---|
| `plano_contas` | `20260615194656 plano_contas` (e `add_parent_codigo_marker_to_plano_contas`) |
| `importacoes_lote` | `20260615194708 importacoes_lote` (e `importacoes_lote_cache_columns`) |
| `despesas` | `20260615194714 despesas` |
| `despesa_revisoes` | `20260615194726 despesa_revisoes` |
| `llm_config` | `20260616001909 llm_config` |
| `app_config` | `20260616002114 app_config_auto_farm_id` |

São resquícios de outro produto (módulo financeiro/LLM) cujo histórico foi copiado. **Não recriar** essas tabelas aqui.

### 4. Lacuna conhecida: policies de `farms`

As policies RLS da tabela `farms` existem apenas no banco (e no dump de réplica), não em nenhum arquivo deste diretório. Elas serão versionadas na migration `0045` do PR #66 (branch `fix/issue-47-farms-admin`). Até esse PR ser integrado, um ambiente criado só com este diretório fica sem essas policies.

## Fonte da verdade e como reconstruir

1. Extrair o esquema real (somente estrutura, sem dados):

   ```bash
   pg_dump "$DATABASE_URL" --schema-only --no-owner --no-privileges \
     --schema=public > esquema_producao.sql
   ```

   (ajuste `--schema` conforme necessário; para um clone fiel use também `--schema=supabase_migrations` se quiser o histórico).
2. Criar o ambiente novo a partir desse dump, **não** reaplicando o histórico do banco nem este diretório às cegas.
3. Para ambientes de teste leves, `supabase/migrations/*.sql` aplicado em ordem cobre as partes versionadas; depois compare com o dump (`diff` de `pg_dump --schema-only` dos dois) e trate cada diferença como débito de versionamento.
4. Toda alteração nova de esquema, inclusive destrutiva, entra aqui como migration **e** é aplicada pelo fluxo normal (manual 06: nunca SQL solto no painel; destrutiva exige plano de volta no design). Desde o hotfix #48 os arquivos novos usam o formato de timestamp da CLI do Supabase (`AAAAMMDDhhmmss_nome.sql`), e não mais `00NN_` (design 0001 §2).

## Núcleo da Central (`central`, `seguranca` e `migracao`) em produção

As migrations `AAAAMMDDHHMMSS_central_*.sql` e `AAAAMMDDHHMMSS_migracao_*.sql` vão para produção **só** pelo workflow `.github/workflows/publicar.yml` (D-998, ajustando a D-731), na sequência automática da `main` e com a aprovação do dono quando o comando sai da lista de permitidos, usando `scripts/aplicar-migrations-nucleo.mjs` (`pnpm migrations:nucleo`, que por padrão só lista as pendentes) e o classificador `scripts/classificar-comandos.mjs`. Ele não usa `supabase db push`, por causa do histórico divergente descrito acima, e registra cada versão do núcleo em `supabase_migrations.schema_migrations` na mesma transação da migration. Passo a passo e volta atrás: `docs/deploy-ambientes.md`.

## Migrations em PRs abertos

- `20261123182034_remove_schemas_backup.sql`: hotfix #48 / issue #125. **Não aplicada em produção** até a release R1, depois do merge do Aprovador e da escalada ao dono (manual 10).

- `20261127120000_plano_tatico.sql`: Plano tático (issue #135, branch `feat/plano-tatico`). **Não aplicada em produção**; só com autorização explícita do dono. Teste: `supabase/tests/plano_tatico.sql`.

Fora elas, nenhuma. As migrations `0042` a `0046` (antes nos PRs #59, #61, #65, #66 e #76) foram integradas em `main` pelo PR #91 e aplicadas em produção em 18/11/2026. Se surgir um PR novo com migration, reservar o número aqui. A `0029` continua reservada (acima).

**Conferência de 18/11/2026 (repo x `supabase_migrations.schema_migrations`):** todo arquivo `0028`, `0030` e `0032`…`0046` tem versão homônima no banco; `0031` e `0021` são as exceções documentadas acima; `0029` não existe em nenhum dos dois lados; o único item do banco sem arquivo é `backup_20261117_antes_correcoes` (documentado).

## Lista de arquivos (verificada por teste)

O teste `src/__tests__/migrationsReadme.test.ts` confere que o README existe e que **cada arquivo listado abaixo existe** neste diretório. Ele **não** exige que todo `.sql` esteja listado (isso quebraria a cada migration nova de outros PRs). Mesmo assim, ao criar uma migration, acrescente-a aqui.

```
0000_add_new_fields_to_distributions_table_for_simplified_flow_without_photos.sql
0001_add_theme_preference_column_to_profiles_table.sql
0002_create_transferencias_table.sql
0003_create_pasto_bloqueios_table.sql
0004_create_indexes.sql
0005_rpc_executar_transferencia.sql
0006_rpc_criar_bloqueio_pasto.sql
0007_rpc_remover_bloqueio_pasto.sql
0008_rpc_listar_pastos_disponiveis.sql
0009_fix_transferencias_rls.sql
0010_transferencias_admin_delete_rls.sql
0011_listar_pastures_disponiveis_retiro.sql
0012_reverter_transferencia_admin.sql
0013_fix_reverter_lots_reservoirs_rls.sql
0014_transferencias_aprovacoes_rls_retiro_capatazes.sql
0015_keepalive_ping_pong_pg_cron.sql
0016_keepalive_insert_only.sql
0017_keepalive_09h_br_insert_16h_br_delete.sql
0018_distributions_admin_delete_rls.sql
0019_alter_listar_pastures_disponiveis_add_farm_id.sql
0020_allow_anon_read_transferencias.sql
0021_add_notes_to_distributions.sql
0022_create_mortes_table_and_rpc.sql
0023_fix_mortes_anon_select_rls.sql
0024_add_listar_mortes_rpc.sql
0025_fix_listar_mortes_types.sql
0026_rpc_criar_batida.sql
0027_add_idempotency_mortes.sql
0028_arquivamento_de_lotes.sql
0030_arquivar_lote_com_animais.sql
0031_baseline_funcoes_producao.sql
0032_transferencia_preserva_lote.sql
0032a_preparacao_dados_producao.sql
0033_um_lote_ativo_por_pasto.sql
0034_nascimentos_e_lotes.sql
0035_seguranca_perfis_convites.sql
0036_estoque_batidas.sql
0037_mortes_valida_fazenda.sql
0038_remover_leitura_anonima.sql
0039_ajustes_revisao_2.sql
0040_rpc_pacote_de_campo.sql
0041_pacote_de_campo_estoque.sql
0042_rls_fecha_anon.sql
0043_fecha_delete_de_retiros.sql
0044_estoque_so_por_rpc.sql
0045_farms_settings_admin.sql
0046_criar_batida_autor.sql
20261123182034_remove_schemas_backup.sql
20261127120000_plano_tatico.sql
20261220120000_central_endurece_codigo_de_reserva_d740.sql
20261220120100_central_custo_horas_so_diretoria_d1038.sql
20261220124800_central_mensalidade_escrita_so_diretoria_d1038.sql
20261222110000_central_relatorio_da_visita_e_versao_do_roteiro.sql
20261222110100_central_amplia_tipos_de_evento_da_acao.sql
20261222110200_central_resposta_do_roteiro_e_acao_validada_no_campo.sql
20261222110300_central_preparo_da_visita_e_fontes_do_relatorio.sql
20261222110400_central_entrega_com_o_relatorio_congelado.sql
20261222110500_central_leitura_das_fotos_do_campo.sql
```

# Como subir as correções da revisão geral para produção

> Nada desta branch foi aplicado no banco de produção. As migrations `0031` a `0038` estão só nos arquivos e foram
> testadas numa réplica local do Postgres (`supabase/tests/replica_local/montar.sh`).

## Ordem importa

**Banco primeiro, app depois.** O app novo chama RPCs com parâmetros novos (por exemplo `p_lote_origem_id`) e
deixou de gravar `profiles.role`/`farm_id` direto. Se o front for publicado antes das migrations, as transferências
falham com "function not found" e o cadastro/convite deixa de funcionar.

Mesmo assim, entre aplicar o banco e publicar o front há uma janela em que o **app antigo** roda contra o
**banco novo**. Nessa janela não funcionam:

- criar fazenda e entrar por convite;
- cadastrar um segundo lote no mesmo pasto;
- transferência com destinos que não somam o total.

Por isso, aplique o banco e publique o front em sequência, num horário sem uso.

## 1. Antes de aplicar as migrations (dados de produção)

1. **Pastos com 2 lotes ativos.** A `0033` aborta enquanto existirem. Na última checagem eram 7 pastos:

   | Pasto | Lotes ativos |
   |---|---|
   | BE- P. 07 | Touros 68 · Garrote aleij 1 |
   | BE- PIQUETE LEITEIRA | Leiteiras 9 · Marruco leiteiras 1 |
   | J 34 | J 34 L1 190 · J 34 L2 192 |
   | P 12B-1 | Repasse 34 · Repasse 118 |
   | P 17-1 | Repasse 112 · Desponte 100 |
   | P 9-1 | Repasse 31 · Repasse 133 |
   | S 70-A | S 70B 96 · S 70A 202 |

   Para cada pasto: junte os animais num lote só, mova um dos lotes para o pasto correto, ou arquive.
   A `0033` lista o que faltar, se algum desses ainda existir.
2. **Estoque negativo.** Na Agrochapada: Milho −2.030, Ureia −420, DDG −525. A constraint nova é `NOT VALID`, então a
   migration aplica mesmo assim. Porém **qualquer atualização futura nessas linhas falha** até o estoque ser corrigido.
   Ajuste o estoque real antes.
3. **Unidade dos ingredientes.** Os 27 ingredientes estão com `unit='ton'`, mas os números são kg. Na `0036` existe um
   `UPDATE ... SET unit='kg'` comentado. Decida se ele roda e descomente antes de aplicar.
4. **`0038_remover_leitura_anonima.sql` vai junto com a `0039`** (decisão do dono). Ela tira a leitura anônima de
   lotes, pastos, distribuições etc. Se o Painel externo lia com a chave anon, ele precisa passar a usar login ou
   service_role.

## 2. Aplicar as migrations

Em ordem: `0031` → `0032` → `0032a` → `0033` → `0034` → `0035` → `0036` → `0037` → `0038` → `0039`.

- A `0039` (revisão 2) traz: RPCs de entrada/ajuste de estoque com histórico (`estoque_movimentos`), alocação de
  aprovação restrita ao retiro, desfazer de lote movido só sem alterações, respostas jsonb para envios simultâneos e
  deadlocks, `excluir_retiro`, remoção das funções `_migration_export_*`, `anon` sem escrita em nenhuma tabela e
  `search_path` fixo. Ela também liga o trigger que **recusa mudar `lots.animal_count` fora das RPCs**: no app antigo,
  editar a quantidade pelo formulário de lote passa a dar erro (salvar com a mesma quantidade continua funcionando).

- A `0031` é a "fotografia" das funções atuais de produção. Ela não muda nada e serve para o PR mostrar o diff real.
- A `0035` apaga 12 vínculos órfãos em `retiro_capatazes`: capatazes sem fazenda e 1 admin de outra fazenda.

Ensaio recomendado antes: rodar `supabase/tests/replica_local/montar.sh` (detalhes no README da pasta).

## 3. Publicar o front

Depois das migrations, faça o merge do PR e o deploy normal (Vercel).

## 4. Depois do deploy

1. **Apagar a Edge Function `create-user`** no painel do Supabase. Ela não exige login e o app não usa.
2. **Revogar o token do GitHub** que está embutido na URL do `git remote` desta máquina. Passe a usar `gh auth login`.
3. **Avisar os administradores que os links de convite antigos** (com o id da fazenda) **deixaram de funcionar.**
   Os novos são gerados em Equipe → Convites.
4. **Renomear lotes** (opcional): há 43 lotes ativos chamados "Lote Transferido", criados pela regra antiga.
   Dá para renomear pela tela de Rebanho.
5. **Validar no celular, com e sem internet:**
   - Modo Campo: registrar abastecimento offline, voltar a ter sinal e conferir o envio e a lista de falhas.
   - Transferência total para pasto vazio: o lote é movido com o mesmo nome.
   - Transferência entre retiros: aparece "Aguardando aprovação".
   - Convite novo: cadastro por link.
   - Exclusão de pasto com animais: tem que ser recusada.

## Pendências conhecidas (fora deste PR)

- **Testes antigos de tema e logo** (`tests/unit` e `tests/integration`): nunca rodavam no vitest e testam o design
  anterior. Ao incluí-los, 12 falham. Decidir se são reescritos ou apagados.
- **`package-lock.json` desatualizado:** ele já divergia do `package.json` antes deste PR. O projeto usa pnpm
  (`pnpm-lock.yaml`). Recomendado remover o `package-lock.json` para o deploy não escolher o gerenciador errado.
- **Fotos das distribuições:** foram removidas do produto numa migration antiga e continuam fora.

# Tarefa: issue #341 · [Núcleo · Adaptador] Leitura do núcleo no apps/central

Implemente a issue #341 (`gh issue view 341`, épico #303): adaptadores de leitura em `apps/central/src/plataforma/supabase/` para as portas de leitura do núcleo (pastagem, padrões, rebanho, nutrição, documentos, e as portas de leitura que as telas já usam em memória: carteira, vínculos/usuário na fazenda, forrageiras, revisão da importação quando houver tabela), com o cliente Supabase e o RLS do usuário, seguindo a ADR 0010 (caminho direto, seção 4). Conversão linha → domínio só por funções testadas (ENG-037).

Contexto: as telas do núcleo (#348 casca, #349 pastos, #350 lotação, #352 PAN, #353 padrões, #354 revisão) usam a Fazenda Exemplo em memória e trocam para o real numa linha de `apps/central/src/app/composicao.ts`. Elas estão em PRs abertos (#406, #419, #418, #415, #414, #417); a casca (#406) deve entrar primeiro. O banco do núcleo e os documentos estão no PR #416 (#318), ainda abrindo caminho na fila do CI: **crie a branch `feat/341-leitura-do-nucleo` a partir de `origin/feat/318-documentos-no-banco`** (confira o nome real com `git ls-remote --heads origin | grep 318`) e integre a origin/main (e a do #406 quando entrar) por commit de merge. Quando #416 entrar na main, integre a main de novo.

Ligue na composição atrás de VITE_FLAG_NUCLEO só as portas cujo adaptador real estiver pronto e testado; o resto continua em memória. Teste de integração contra o Supabase local com o seed: consultor A lê a Fazenda Exemplo e recebe lista vazia na fazenda do consultor B. Erro de rede vira Resultado de erro, sem dado pessoal no log (ENG-112).

O dono delegou as aprovações (D-924): decida você e registre no PR.

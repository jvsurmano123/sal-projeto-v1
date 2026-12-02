# Tarefa: issue #342 · Edge Functions de ajuste do pasto, vedação e categoria de lote importado

Implemente a issue #342 (`gh issue view 342`, épico #306) seguindo o molde das Edge Functions de padrões que já estão na main (#407: `supabase/functions/editar-padrao`, `publicar-padrao`, `ajustar-padrao-fazenda`, `_compartilhado/`), a base da #208 e a ADR 0010. Os casos de uso de cadastro estão na main (#337: ajustar pasto, registrar vedação, corrigir categoria de lote importado).

Branch `feat/342-functions-cadastro-nucleo` criada a partir de `origin/feat/318-documentos-lotacao-forrageiro-entrega` (PR #416, banco de documentos e o gatilho de auditoria `central.auditar_escrita()`, ainda na fila do CI), com a origin/main integrada por commit de merge. Quando #416 entrar, integre a main de novo. Atenção: o PR #409 (aal2: RLS e Edge Functions exigem segundo fator da equipe Máxima) e o #420 (testes Deno importam os arquivos em memória direto, sem o índice de `@central/aplicacao/testes`, que importa vitest) estão na fila; siga o padrão do #420 nos testes Deno e, quando o #409 entrar, ajuste ao aal2.

Teste por perfil (consultor com vínculo grava; gestor e consultor sem vínculo: 403), auditoria com antes/depois/autor e idempotência pela chave. O dono delegou as aprovações (D-924).

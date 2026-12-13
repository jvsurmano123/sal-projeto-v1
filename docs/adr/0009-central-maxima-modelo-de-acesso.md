# ADR 0009 · Central Máxima: modelo de acesso (autorização única + RLS como barreira)

> Autor: Arquiteto · Data: 27/11/2026 · Status: **aceita** pelo dono em 27/11/2026
> Decisões de origem: D-050 a D-058, D-066, D-217 a D-221, D-338 a D-348, D-714 a D-717, D-740 no registro de decisões de produto (mantido no Traycer)

## Contexto
No Sal, cada usuário pertence a **uma única fazenda** (`profiles.farm_id`, `get_user_farm_id`), e as permissões são fixas por papel, espalhadas em RLS e no código. A Central precisa de:
- **Cliente → várias fazendas** (D-344), com usuários da fazenda presos a uma única fazenda (D-348), exceto o dono, que vê todas as fazendas do cliente.
- **Hierarquia da Máxima** em três níveis: diretoria vê tudo, gestor vê a sua região, consultor vê a sua carteira (D-050). Há também o consultor secundário (D-051) e a troca temporária de responsável (D-342).
- **Matriz de permissões padrão por perfil, ajustável por usuário** pelo admin da fazenda (D-053, D-058).
- **Agentes (MCP) e IA** agindo com as permissões de quem os conectou (D-218, D-219, D-654).
- **A mesma regra** em telas, API, MCP, IA e offline.

## Opções consideradas
| Opção | Prós | Contras |
|---|---|---|
| **A. Serviço único de autorização no núcleo + RLS como barreira** | Uma regra para todos os canais; a matriz ajustável fica fácil de expressar; o RLS protege contra erro de código | Duas camadas para manter coerentes |
| B. Só RLS | Proteção no banco | A matriz ajustável fica difícil; não roda offline |
| C. Só no código | Simples | Um erro no servidor vaza dados |

## Decisão
**Opção A.**
1. **Escopo por vínculos explícitos**: uma tabela de vínculos usuário ↔ fazenda com o papel do vínculo (usuário da fazenda, dono do cliente, consultor responsável, consultor secundário, gestor da região, diretoria, diretoria técnica). Trocar consultor, mudar região ou desligar alguém altera os vínculos, com auditoria. **O RLS e o núcleo leem a mesma fonte.**
2. **Permissões = perfil + exceções**: o perfil define o padrão da matriz e o usuário guarda só as exceções, com auditoria. Mudar o padrão atualiza todos os que não têm exceção.
3. **Uma função única de autorização no núcleo** (ADR 0006) responde "este usuário pode fazer esta ação nesta fazenda?". Telas, Edge Functions, API, MCP, IA e o app offline usam essa mesma função.
4. **O RLS é a barreira final**: garante, no banco, que ninguém lê ou grava fora do escopo de fazendas, mesmo com erro no código. Regras finas da matriz ficam no núcleo; o escopo de fazendas fica nos dois.
5. **Agentes e IA usam token delegado** (OAuth), com as permissões do usuário, revogável a qualquer momento. A auditoria marca "via agente" ou "sugerido por IA".
6. **2FA obrigatório** para a equipe Máxima (D-740).
7. **Testes de permissão perfil a perfil** bloqueiam o CI (D-734).
8. **O nível da sessão (`aal`) que a Edge Function passa ao banco vem só do token verificado.** O verificador de sessão (`verificadorDeSessaoSupabase.ts`) valida o token com `auth.getUser` e só então lê o `aal` desse mesmo token. Nenhum chamador do servidor passa `'aal2'` por conta própria, sem essa conferência. É esse nível que as funções do banco usam para exigir o segundo fator (D-740). Adendo de 13/12/2026, do parecer do #626 (E16).

## Consequências
- **Mais fácil:** acrescentar um canal novo (API, MCP, IA) sem reescrever permissões; explicar e auditar quem vê o quê.
- **Mais difícil:** manter o RLS e o núcleo coerentes, o que exige testes automáticos que comparem os dois; as políticas RLS por vínculo precisam de índices para não ficarem lentas na carteira.
- **Vigiar (adendo de 13/12/2026):** um caminho novo que chame o banco em nome do usuário precisa receber o nível da sessão do verificador, e não de um parâmetro, de um cabeçalho ou de um valor fixo.
- **Vigiar:** o desempenho do RLS em consultas de carteira (gestor e diretoria); os vínculos órfãos quando alguém sai da Máxima; as funções `SECURITY DEFINER` (o advisor já aponta 31 no schema antigo), que devem ser exceção no schema novo.

## Explicação para o dono
Cada pessoa ganha "chaves" para as fazendas que pode acessar, com o papel que tem em cada uma: consultor, gestor, gerente da fazenda etc. Quem decide o que cada um pode fazer é uma regra única, que vale igual no app, no celular sem internet, na API e para um agente de IA. Por baixo, o banco tem uma segunda tranca: mesmo que algum código erre, ninguém consegue ver dados de uma fazenda que não é sua.

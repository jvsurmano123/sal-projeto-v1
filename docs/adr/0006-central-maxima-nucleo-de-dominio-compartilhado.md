# ADR 0006 · Central Máxima: núcleo de domínio em TypeScript, compartilhado entre celular e servidor

> Autor: Arquiteto · Data: 27/11/2026 · Status: **aceita** pelo dono em 27/11/2026
> Decisões de origem: D-221, D-704 a D-706, D-718 a D-723, D-654 em [`docs/produto/central-maxima/decisoes-de-produto.md`](../produto/central-maxima/decisoes-de-produto.md)

## Contexto
Hoje a regra de negócio está espalhada: 34 arquivos importam o client Supabase direto, 10 deles são telas, e parte das regras vive em funções `SECURITY DEFINER` do banco (`docs/arquitetura.md` §3). Só `src/entities/lots/` é regra pura.

A Central exige que **a mesma regra** valha em cinco lugares:
- nas **telas** (online);
- no **celular offline**, para a instrução de cocho (D-082, D-083) e as validações;
- na **API** (D-213);
- no **MCP** (D-221);
- no **assistente de IA** (D-654).

Além disso, os cálculos precisam ser reproduzíveis com as versões usadas (D-722).

## Opções consideradas
| Opção | Prós | Contras |
|---|---|---|
| **A. Núcleo TypeScript puro e compartilhado** | Uma regra só, rodando no celular e no servidor; testável sem banco | Exige servidor que rode TypeScript para revalidar |
| B. Regras em funções SQL | Fonte única no servidor | Não roda offline: teria de duplicar no app |
| C. Regras só no servidor | Centralizado | Offline exige duplicar a regra no app |

## Decisão
**Opção A.**
1. Um **pacote de domínio puro** (sem React, sem Supabase, sem acesso a rede) contém entidades, regras, validações e cálculos. Ele é importado pelo app, pelas Edge Functions e pelos testes.
2. **O servidor revalida toda escrita** com o mesmo núcleo, venha do celular, da API, do MCP ou da IA. O celular valida só para dar resposta rápida. As escritas passam por Edge Functions, e não mais direto do app para tabelas e RPCs.
3. **Cálculos pesados rodam no servidor** (fechamento, projeções, saúde, previsão de núcleo, indicadores), disparados pela fila quando os dados mudam, e ficam **guardados prontos para leitura**. O celular calcula só o necessário offline.
4. **Todo resultado guarda as versões usadas** (padrões, fórmulas, planos, regra de cálculo). Quando a regra muda, o sistema recalcula tudo, e os PDFs já entregues continuam como foram.
5. **O banco** guarda os dados, garante o acesso (RLS, ADR 0009) e a integridade (chaves, restrições), **sem regra de negócio pesada**.

## Consequências
- **Mais fácil:** uma regra só para todas as portas de entrada (telas, API, MCP, IA); testes rápidos do núcleo sem banco; adicionar canais novos sem duplicar regra.
- **Mais difícil:** o núcleo precisa ficar livre de dependências de plataforma (rede, IndexedDB, Deno), o que exige disciplina e uma regra de lint de importação. As Edge Functions têm limite de tempo e memória, então recálculos longos são quebrados em partes pela fila (D-718).
- **Vigiar:** o tamanho do núcleo no bundle do celular (orçamento D-743); importações proibidas no pacote de domínio; divergência entre versões do núcleo no aparelho e no servidor, resolvida pelo versionamento do evento e por "atualize o app".

## Explicação para o dono
Todas as regras e contas da Central ficam escritas uma vez só, num "cérebro" que roda tanto no celular, inclusive sem internet, quanto no servidor. Assim, o número que o suplementador vê no campo é calculado pela mesma regra que o consultor vê na Central e que um agente de IA usaria. O servidor confere tudo de novo antes de gravar, então um celular desatualizado ou com defeito não consegue gravar um dado inválido.

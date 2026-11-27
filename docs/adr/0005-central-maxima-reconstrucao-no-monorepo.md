# ADR 0005 · Central Máxima: reconstrução no mesmo repositório, com schema novo no mesmo banco

> Autor: Arquiteto · Data: 27/11/2026 · Status: **aceita** pelo dono em 27/11/2026
> Decisões de origem: D-002, D-500, D-505, D-700 a D-703 em [`docs/produto/central-maxima/decisoes-de-produto.md`](../produto/central-maxima/decisoes-de-produto.md)
> **Revisa** a [ADR 0004](0004-central-maxima-evoluir-o-sal.md): a premissa "evoluir por módulo novo sem reescrever" foi substituída.

## Contexto
A ADR 0004 escolheu evoluir o Sal com um módulo `consultoria` isolado, sem mexer no modelo de dados existente. A descoberta de produto de 27/11/2026 mudou as premissas:

1. **Os dados precisam conversar** (D-003). O diagnóstico (seção 23 do registro) mostrou que o modelo atual não tem histórico de lote, trata categoria como texto livre, não liga consumo a estoque e tem módulos isolados. Um módulo novo por cima disso herdaria todos esses problemas.
2. **A refatoração completa foi liberada** (D-002), desde que conceitos e funcionalidades sejam mantidos.
3. **O lançamento será único** (D-500), sem piloto (D-501). Não há necessidade de convivência longa entre o modelo antigo e o novo.
4. **As 15 fazendas em uso diário** precisam continuar operando até a virada (D-505), e todo o histórico delas deve ser migrado (D-217).
5. O ativo mais caro do Sal continua sendo a **experiência com o offline** (outbox, pacote de campo, service worker).

## Opções consideradas
| Opção | Prós | Contras |
|---|---|---|
| **A. Mesmo repo como monorepo + schema novo no mesmo banco** | Mantém CI, histórico, testes e o aprendizado do offline; um só projeto Supabase; migração interna ao banco | Exige disciplina para os dois modelos não se misturarem |
| B. Mesmo repo + banco novo | Isolamento total dos dados | Dois projetos Supabase; migração entre bancos |
| C. Repositório novo | Começo limpo | Perde CI e histórico; precisa copiar o que for reaproveitado |
| D. Refatoração incremental no mesmo schema | Menos ruptura | Carrega o modelo antigo por muito tempo, o que contradiz D-003 |

## Decisão
**Opção A.**
1. **O repositório vira monorepo** com pacotes separados: núcleo de domínio, app (PWA) e servidor (Edge Functions). O app atual continua na `main`, em produção, até o dia D.
2. **O schema novo da Central fica no mesmo projeto Supabase**, ao lado das tabelas atuais.
3. **A plataforma continua Supabase** (Postgres, Auth, Storage, Realtime). **O front-end continua React + Vite + PWA.**
4. **O código novo entra na `main` desligado por feature flags** (D-732). Não há branch longa.

## Regras obrigatórias (mesmo banco, dois modelos)
- O schema novo **não tem chave estrangeira** para tabelas do schema antigo. Só o script de migração lê os dois.
- RLS, funções e permissões do schema novo são **independentes** das antigas.
- Ensaios de migração (D-504) rodam numa **branch do Supabase**, nunca em produção.
- Depois da virada e do período só leitura, o schema antigo é **arquivado e removido**, com trava, como foi feito na #131.

## Consequências
- **Mais fácil:** reaproveitar CI, testes e o conhecimento do offline; manter o app atual funcionando; uma única conta e um único projeto de infraestrutura.
- **Mais difícil:** dois modelos convivem no mesmo banco até o dia D, e qualquer descuido mistura os dois. Os advisors do Supabase vão listar objetos dos dois schemas.
- **Vigiar:** consultas da Central que leiam tabelas antigas fora do script de migração, que são proibidas; o tamanho do banco durante a convivência.

## Explicação para o dono
A Central vai ser construída neste mesmo projeto, mas com uma base de dados nova e organizada, guardada "numa gaveta separada" dentro do mesmo banco. O app atual continua funcionando normalmente para as fazendas até o dia da virada. Nesse dia, os dados das 15 fazendas são convertidos para a gaveta nova e todos passam a usar a Central. Isso aproveita o que já funciona, como o offline, os testes e o CI, sem carregar os problemas do modelo antigo.

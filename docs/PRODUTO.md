# Central Máxima

## O que é

A Central Máxima é o sistema da **Máxima Agronegócios**, uma consultoria de pecuária de corte com sede em Goiânia (GO). Ela reúne num só lugar o trabalho do consultor, o acompanhamento da gestão e a operação diária das fazendas atendidas.

A Máxima vende **produtos de consultoria**: PAN, fechamento de consumo, PBC, tratos culturais, fechamento de carga suporte, planejamento alimentar, calendário sanitário, plano tático e retrospectiva. A Central é onde esses produtos são planejados, publicados, entregues ao cliente e cobrados na execução do campo.

É um PWA (React + Supabase): no computador, para a equipe Máxima e o dono; no celular, para o campo, funcionando offline por dias.

## Para quem

| Quem | O que faz na Central |
|---|---|
| **Consultor** | Atende uma carteira de clientes. Faz a implantação, as visitas, os planos e as entregas. Vê todos os dados das fazendas que atende e edita o planejamento. |
| **Gestor** | Acompanha os consultores e os clientes de uma região: carteira, equipe, capacidade, custo e aprovações. Vê, comenta e aprova, mas não edita plano. |
| **Diretoria / Diretoria técnica** | A diretoria vê a Máxima inteira. A diretoria técnica mantém os **Padrões Máxima**: categorias, forrageiras, tolerâncias, modelos sanitários e faixas de meta. |
| **Dono do cliente** | Acompanha a própria fazenda: visão geral, rebanho, pastagem, estoque, nutrição, planos, metas e documentos. Aprova lançamentos sensíveis e vê os valores em R$. |
| **Campo** (gerente, capataz, vaqueiro, suplementador) | Lança no celular o dia a dia da fazenda, de acordo com a permissão de cada perfil. |

As fazendas que ainda não são clientes continuam no **app atual** (o legado, em `src/`). A Central tem login próprio: cada pessoa cria a senha no primeiro acesso, pelo convite ou pelo código provisório. A senha do app atual não vale na Central.

## Como o trabalho flui

1. **Implantação**: o consultor cadastra o cliente, as fazendas, os retiros, os pastos e o rebanho. Os dados do app atual podem ser importados e revisados.
2. **Planejamento**: o consultor monta os planos da fazenda (PAN, lotação, planejamento forrageiro, plano tático, calendário sanitário…) em rascunho e os **publica**. Cada publicação gera uma nova versão.
3. **Entrega**: a versão publicada é congelada e vai para o cliente no app e em PDF.
4. **Execução no campo**: o PAN vira a instrução de cocho. O campo lança a distribuição, o rebanho, o estoque, a batida, o sanitário, os tratos e as ações, offline, e tudo sobe quando a rede volta.
5. **Acompanhamento**: com o que o campo lança, a Central mostra alertas, fechamento de consumo, índice de execução e saúde do cliente. A gestão vê a carteira, quem está em risco e o resultado da equipe.

## Módulos

| Área | Funcionalidades (`apps/central/src/funcionalidades/`) |
|---|---|
| Acesso e casca | `acesso` (entrar, 2FA da equipe Máxima, convites), `casca`, `administracao`, `suporte`, `reportar-problema`, `ajuda-da-tela` |
| Consultor | `carteira`, `consultor` (rotina, visitas, despesas, implantação), `rotina`, `entrega`, `revisao-da-importacao` |
| Planos da fazenda | `nutricao-pan`, `lotacao`, `planejamento` (forrageiro e alimentar), `pastos` |
| Cliente (visão do consultor) | `cliente`, `cliente-visao`, `cliente-cadastro`, `cliente-rebanho`, `cliente-pastagem`, `cliente-estoque`, `cliente-nutricao`, `cliente-planos`, `cliente-rotina`, `cliente-documentos` |
| Dono da fazenda | `fazenda-do-dono` |
| Gestão e diretoria | `gestao-regional`, `padroes`, `padroes-maxima` |
| Campo (celular, offline) | `campo`: distribuição, rebanho, estoque e batida, pasto, sanitário, tratos, ações e pendências |

A regra de negócio fica em `packages/dominio`, os casos de uso em `packages/aplicacao` e os contratos em `packages/contratos`. O banco é o schema `central` no Supabase.

## Onde ler mais

- [`GLOSSARY.md`](../GLOSSARY.md): o vocabulário do produto (plano tático, PAN, lotação, entrega…).
- [`DESIGN.md`](../DESIGN.md): o padrão visual.
- [`adr/`](adr/): as decisões de arquitetura.
- [`deploy-ambientes.md`](deploy-ambientes.md) e [`backup-diario.md`](backup-diario.md): a publicação e o backup.

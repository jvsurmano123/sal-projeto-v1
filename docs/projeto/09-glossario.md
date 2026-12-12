# 09 — Glossário

> Fonte principal: `GLOSSARY.md` (raiz). Os termos técnicos entram pela leitura do código. O
> `GLOSSARY.md` é a fonte de verdade do vocabulário de **produto**; este documento repete e amplia para
> consulta rápida.

## 1. Domínio pecuário

| Termo | Tabela | Significado |
|---|---|---|
| **Fazenda** | `farms` | Unidade multi-tenant. Multi-tenant = **1 usuário ↔ 1 fazenda** (`docs/arquitetura.md:86`). |
| **Retiro** | `retiros` | Subdivisão da fazenda com um ou mais pastos; o capataz se vincula a retiros (`retiro_capatazes`). |
| **Pasto** | `pastures` | Área de pastagem, com geometria GeoJSON e capacidade. |
| **Cocho / Reservatório** | `reservoirs` | Onde o sal/suplemento é colocado. |
| **Lote** | `lots` | Agrupamento de animais de um pasto; **um lote ativo por pasto**. |
| **Abastecimento / distribuição** | `distributions` | Entrega de sal no cocho/reservatório. |
| **Suplemento** | `supplements` | Produto com consumo em g/dia por cabeça. |
| **Insumo** | `supplement_ingredients` | Matéria-prima da fabricação; estoque em kg. |
| **Fórmula** | `supplement_formulas` | Composição de um suplemento. |
| **Batida** | `supplement_batches` | Fabricação de um lote de suplemento, baixando insumos. |
| **Nascimento** | `births` | Registro de bezerros por raça+sexo. |
| **Morte** | `mortes` | Baixa de animais por causa. |
| **Transferência** | `transferencias` | Movimentação de gado entre pastos, com aprovação por retiro. |
| **Confinamento** | `confinement_data` | Lançamentos mensais de desempenho/custos do confinamento. |
| **Reposição** | `replacement_data` | Compra de animais (lançamentos mensais). |

## 2. Plano tático (de `GLOSSARY.md:5-43`)

| Termo | Definição (glossário oficial) |
|---|---|
| **Plano tático** | O conjunto das entradas planejadas de uma fazenda, que mostra quantas cabeças entram em terminação e quando saem para o abate. _Evite_: plano de terminação, plano de confinamento, cronograma. |
| **Cronograma de abates** | A visão do plano pelas saídas para abate, mês a mês. _Evite_: escala de abate (agenda do frigorífico). |
| **Entrada planejada** | Grupo de cabeças que entra num sistema de terminação numa data, com uma média de dias até a saída. _Evite_: fechamento, lote planejado. |
| **Situação da entrada** | `planejada` \| `realizada` \| `cancelada`. _Evite_: status, concluída. |
| **Fechar (cabeças)** | Expressão de campo para colocar cabeças num sistema; é o que a entrada planejada registra. |
| **Sistema de terminação** | Como a fazenda termina o gado (Confinamento, Semiconfinamento, Sequestro, Terminação a pasto); cada fazenda mantém a sua lista. _Evite_: modalidade, tipo de confinamento. |
| **Capacidade** | Máximo de cabeças que um sistema comporta ao mesmo tempo; passar dela é **alerta, não impedimento**. _Evite_: lotação (é de pasto, cabeças/ha). |
| **Sequestro** | Sistema de terminação com confinamento curto, normalmente na seca, para aliviar os pastos. |
| **Dias de terminação** | A média de dias que as cabeças ficam no sistema. _Evite_: dias de cocho (vale só para confinamento e semi). |
| **Saída para abate** | Data de entrada + dias de terminação. _Evite_: embarque, abate (ocorre no frigorífico). |
| **Consultor** | Profissional externo que acompanha várias fazendas e planeja com elas o plano tático. _Evite_: controller (é o papel no sistema). O conceito **não existe** no código atual (`docs/arquitetura.md:14`). |

## 3. Técnicos do app

| Termo | Significado | Onde |
|---|---|---|
| **Escopo** | `<farmId>:<userId>`; isola os dados no banco local. | `src/lib/bancoLocal.ts` |
| **Pacote de campo** | jsonb da RPC `pacote_de_campo` com todos os dados de campo; gravado no aparelho. | `src/lib/pacoteDeCampo.ts` |
| **Banco local (`sal-campo`)** | Icone Dexie com a cópia local dos dados. | `src/lib/bancoLocal.ts` |
| **Outbox** | Fila única de escrita offline; o `id` do item **é** a chave de idempotência. | `src/lib/outbox/**` |
| **Efeito otimista** | Alteração local aplicada antes do envio (`_pendentes`, `_remover`, `_otimista`). | `src/lib/outbox/otimista.ts` |
| **Pendências** | Lançamentos no aparelho ainda não enviados (`aguardando` / `comProblema`). | `src/features/pendencias/` |
| **Pronto para o campo** | Estado do aparelho com pacote fresco + app instalado. | `src/features/field/lib/statusDoAparelho.ts` |
| **Selo de idade** | "Dados de X atrás" (idade do último pacote). | `src/lib/idadeDados.ts` |
| **CacheEngine** | Cache chave/valor no idb-keyval (`cache_<chave>`), hoje sem expiração. | `src/lib/CacheEngine.ts` |
| **Sessão pronta** | Access token válido garantido antes de sincronizar. | `src/lib/sessaoPronta.ts` |

## 4. Papéis (do sistema)

`admin` (administrador), `controller` (controladoria), `foreman` (capataz), `cowboy` (vaqueiro),
`supplementer` (suplementador/distribuidor), `viewer` (leitor). Detalhes em `01-visao-geral.md` §3 e
`src/features/auth/permissoes.ts`.

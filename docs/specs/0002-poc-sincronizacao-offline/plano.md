# Prova de conceito · Sincronização offline da Central Máxima

> Dono: @jvsurmano123 · Plano: 27/11/2026 · Status: **cancelada em 01/12/2026** (D-893). O motor é a fila própria (D-894), validada por testes automáticos durante a construção do módulo de campo (D-895 a D-897); ver a [ADR 0008](../../adr/0008-central-maxima-sincronizacao-offline.md). Este plano fica só como registro; os cenários da seção 3.3 viraram os testes obrigatórios da ADR.
> Decide a [ADR 0008](../../adr/0008-central-maxima-sincronizacao-offline.md) (motor de sincronização e limite do pacote offline).
> Decisões de origem: D-711, D-712, D-713, D-718, D-743 e as decisões da rodada de planejamento abaixo (D-746 a D-749).

## 1. Pergunta que a prova responde

> **Para a Central, a sincronização offline deve ser a evolução da nossa fila própria (outbox + Dexie) ou o PowerSync? E o histórico completo de uma fazenda grande cabe e roda bem num Android de entrada?**

## 2. Decisões de planejamento

| Código | Decisão |
|---|---|
| D-746 | **Aparelho: emulador Android** com perfil de entrada (2 GB de RAM, CPU limitada a 4× mais lenta, rede 3G lenta e intermitente). _Limitação aceita: bateria não é medida e a memória fica aproximada. Esses critérios saem como "estimados" no relatório._ |
| D-747 | **Candidatos: fila própria (evolução da outbox + Dexie para eventos) vs. PowerSync.** |
| D-748 | **Prazo: até 2 semanas** (10 dias úteis). |
| D-749 | **Código descartável**: fica na pasta `poc/sincronizacao/`, numa branch própria, fora do app e do CI principal. É apagado depois do relatório, e a Central começa limpa com o motor escolhido. |

## 3. Cenário de teste

### 3.1 Fazenda sintética "grande" (D-232)

| Item | Volume |
|---|---|
| Cabeças | 30.000 |
| Pastos / retiros | 300 / 8 |
| Lotes ativos | ~300, com composição de 2 a 4 categorias cada |
| Cochos | ~450 |
| Histórico | **3 anos** de eventos |
| Distribuições no cocho | ~2 por lote por semana → ~95 mil eventos |
| Demais eventos (pesagem, transferência, nascimento, morte, desmama, batida, estoque, sanitário) | ~40 mil eventos |
| **Total** | **~135 mil eventos** + cadastros + foto atual |

A massa é gerada por script, com distribuição realista (picos de nascimento, seca, abates), **sem nenhum dado real de cliente**.

### 3.2 Modelo mínimo usado nos dois candidatos
O mesmo nos dois, para a comparação ser justa:
- **Cadastros:** fazenda, retiro, pasto, lote (composição), cocho, item de estoque.
- **Eventos (ADR 0007):** distribuição, transferência, pesagem, morte, nascimento e entrada/baixa de estoque, com data do fato (dia da fazenda) + data de registro + **versão da entidade**.
- **Foto atual:** composição e local do lote e saldo de estoque, calculados dos eventos.
- **Uma regra do núcleo** rodando nos dois lados: a instrução de cocho (D-083) e a validação de "cabeças não podem ficar negativas".
- **Servidor:** Edge Function que revalida e grava o evento, detectando conflito por versão (D-713).

### 3.3 Cenários executados (nos dois candidatos)

| # | Cenário | O que mede |
|---|---|---|
| C1 | **Primeiro download** da fazenda grande, em rede 3G lenta | Tamanho do pacote (MB), tempo até poder usar, retomada se a conexão cair no meio |
| C2 | **Abrir telas** com tudo local: lista de lotes, linha do tempo de um lote, instrução de cocho, saldo de estoque | Tempo até a tela ficar utilizável (alvo D-743: ≤ 3 s) |
| C3 | **7 dias offline** simulados: ~600 eventos lançados (distribuições, mortes, transferências, pesagens) | Velocidade de gravação local, memória e estabilidade sem rede |
| C4 | **Volta do sinal**: sincroniza os ~600 eventos | Tempo total, falhas, reenvios, nenhum evento perdido nem duplicado |
| C5 | **Conflito**: dois aparelhos offline mexem no mesmo lote (transferência × mortes) | O conflito é detectado e vai para revisão; o resto entra |
| C6 | **Sinal instável**: rede cai e volta durante a sincronização | Idempotência: nada duplicado, nada perdido |
| C7 | **Tipo novo de evento**: acrescentar "desmama" do zero | Esforço em horas e arquivos tocados (custo de manutenção futuro) |
| C8 | **Atualização do app** com eventos pendentes na fila | Nada se perde ao trocar de versão |
| C9 | **Edge Function sob carga**: 15 fazendas sincronizando ao mesmo tempo | Tempo de resposta e limites de tempo e memória (D-718) |

## 4. Critérios de decisão

| Critério | Peso | Como mede | Alvo |
|---|---|---|---|
| Integridade (C4, C5, C6, C8) | **Eliminatório** | Eventos perdidos ou duplicados | **Zero** |
| Abrir telas (C2) | Alto | Tempo no emulador de entrada | ≤ 3 s |
| Pacote e 1º download (C1) | Alto | MB e minutos em 3G | Registrar; vira o limite de D-743 |
| Esforço por tipo novo de evento (C7) | Alto | Horas e arquivos | Menor é melhor |
| Sincronização após 7 dias (C4) | Médio | Minutos | ≤ 2 min para ~600 eventos |
| Memória (C3) | Médio | Pico de RAM do app (estimado) | Sem travar com 2 GB |
| Custo mensal | Médio | Preço do PowerSync na escala de D-232 (a levantar na documentação oficial) | Registrar |
| Dependência externa e aprendizado | Médio | Avaliação qualitativa | Registrar |
| Bateria | — | Não medida (D-746) | Estimada |

**Regra de decisão:** um candidato que falhe na **integridade** está fora. Entre os que passarem, ganha o de melhor soma ponderada. Se o **histórico completo** não cumprir o alvo de abrir telas ou o tamanho do pacote ficar inviável em 3G, o relatório traz a alternativa da janela de histórico, e a decisão volta para o dono (D-712).

## 5. Cronograma (10 dias úteis)

| Dias | Atividade |
|---|---|
| 1 | Gerador da fazenda sintética + modelo mínimo + Edge Function de gravação com conflito por versão |
| 2–4 | **Candidato A: fila própria** (outbox + Dexie para eventos) + C1 a C9 |
| 5–7 | **Candidato B: PowerSync** + C1 a C9 |
| 8 | Repetir as medições (3 rodadas por cenário) e consolidar os números |
| 9 | Relatório comparativo + recomendação |
| 10 | Apresentação ao dono, decisão, atualização da ADR 0008 e de D-743, e remoção do código (D-749) |

Antes do dia 1: consultar a documentação atual do PowerSync (integração com Supabase, SDK web/PWA, preço), conforme a regra do projeto de usar o Context7 antes de instalar dependências.

## 6. Entregáveis

1. **Relatório** em `docs/specs/0002-poc-sincronizacao-offline/relatorio.md`, com números de cada cenário, nos dois candidatos e em três rodadas.
2. **Recomendação** com a escolha do motor, o limite do pacote offline e a decisão sobre histórico completo × janela.
3. **ADR 0008 atualizada** para "aceita" com o motor escolhido; **D-743** com o limite do pacote.
4. **Lista de riscos** que a prova não cobriu (bateria, aparelho físico, iPhone/Safari, D-231), para testar cedo na construção.

## 7. Fora do escopo da prova
- Telas reais da Central, design e permissões completas (a prova usa um usuário fixo por fazenda).
- iPhone/Safari: fica como risco listado (D-231) e deve ser testado logo no início da construção.
- Fotos e áudios (D-729): o envio em segundo plano é um mecanismo separado.
- Migração das 15 fazendas.

## 8. Riscos da própria prova
| Risco | Mitigação |
|---|---|
| O emulador não reflete um aparelho real | Margem de segurança nos alvos; teste em aparelho físico logo no início da construção |
| Comparação injusta (um candidato mais bem implementado) | Mesmo modelo, mesmos cenários, mesmas três rodadas; código revisado |
| Prazo de 2 semanas curto para os dois candidatos | Ordem fixa (A depois B) e cenários C7 a C9 com tempo limitado; o que não couber vai para o relatório como "não medido" |
| Massa sintética irreal | Gerador com sazonalidade e proporções tiradas das fazendas atuais (só contagens agregadas, nenhum dado pessoal) |

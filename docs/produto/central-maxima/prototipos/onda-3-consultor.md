# Onda 3B · Rotina do consultor (30/11/2026)

> Diário da onda 3B dos protótipos da Central Máxima. Base: **design system original** (página `01 · Design system`, D-850 a D-858), marca D-859 e cascas da página `02 · Cascas e navegação` (D-860 a D-867).
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `04 · Consultor`.
> **Status:** retomada por decisão do dono, no design system original (a página "00 · Direção de arte" e o arquivo "Variacoes design system" **não** foram usados). Todas as telas da tarefa estão desenhadas em PC e celular. Nenhum código, `DESIGN.md`, inventário ou registro de decisões foi alterado; nada de git.

---

## 1. Pranchetas

Organização na página: **linha de cima = PC** (1440 px, na ordem dos códigos); **linha do meio = celular** (360 px); **embaixo = moldes** (`_base PC` e `_base celular`, cópias das cascas S-01 e S-02 usadas para montar as telas).

### PC

| Prancheta | Código | Decisões | O que mostra |
|---|---|---|---|
| T-100 · Meu dia · PC | T-100 | D-185, D-624, D-180, D-190, D-191, D-184 | 4 números do dia, agenda de hoje (check-in, "continuar implantação", selo "no aparelho"), resto da semana, alertas novos, entregas a vencer, **cliente em risco**, ações vencidas com "Validar" |
| T-101 · Carteira · PC | T-101 | D-155, D-643, D-624, D-181, D-210 | Lista densa (Lista/Cartões), filtros, ordenação, **nota sem satisfação**, **semáforo por área** com ícone e palavra, última visita × frequência, renovação, alertas, Exportar, Novo cliente |
| T-102 · Agenda · semana · PC | T-102 | D-180, D-181, D-176 | Semana com visitas e prazos de entrega, painel **frequência contratada × feita** por cliente e prazos do mês |
| T-103 · Roteiro da semana no mapa · PC | T-103 | D-634 | Mapa com base e ordem sugerida, lista com km por trecho, total, economia × sua ordem, "só online" |
| T-105 · Relatório de visita · editor · PC | T-105 | D-317, D-649, D-650 | Barra do documento (rascunho, prazo), **"Rascunho por IA"** com aceitar/descartar, roteiro vindo do check-out, "o que a IA usou", cota |
| T-106 · Alertas · tratar com justificativa · PC | T-106 | D-190 a D-193 | Lista por gravidade e gaveta: o que disparou, limite do cliente × padrão, **tratar com justificativa** ou **gerar ação** com origem |
| T-107 · Ações · validar concluídas · PC | T-107 | D-184 | Abas (para validar, abertas, vencidas, concluídas), filtros, tabela com origem, área, prioridade; **Validar** / **Reabrir com motivo** |
| T-108 · Despesas e km · mês · PC | T-108 | D-634 a D-637 | Situação da aprovação, km do odômetro, despesas, sem comprovante, tabela por visita/cliente, relatório de reembolso |
| T-109 · Conhecimento e trilha · PC | T-109 | D-644, D-645 | Trilha com progresso e módulos, materiais e casos recentes |
| T-110 · Assistente de IA · conversa · PC | T-110 | D-648 a D-654 | Contexto, resposta com **fontes numeradas**, **ação sugerida para confirmar**, cota, perguntas prontas |
| T-113 · Previsão de núcleo da carteira · PC | T-113 | D-118, D-043 | Cliente × mês em sacos/kg, total "≈" quando há cliente estimado, cliente sem núcleo Máxima |
| T-120 · Novo cliente · duplicado bloqueado · PC | T-120 | D-341, D-343 | Produtor (PF/empresa), **CNPJ duplicado bloqueado** com saída, sócios, fazendas com frequência contratada |
| T-121 · Implantação · 3 Pastos · importar KML · PC | T-121, T-283 | D-188, D-311 | **Paridade da importação de pastos** (ver seção 2) dentro do assistente em etapas |
| T-121 · Implantação · 3 Pastos · separar por retiro (modal) · PC | T-121 | D-311 | Modal da **separação inteligente por retiro** |
| T-121 · Implantação · 4 Lotes · cadastro em massa · PC | T-121, T-214 | D-188, D-312 | **Paridade do cadastro de lotes em massa** + era estimada e raça |
| T-121 · Implantação · 8 Abrir a fazenda · PC | T-121 | D-311, D-313 | Checklist do mínimo, estoque pulado ("saldo inicial desconhecido"), usuários convidados, abrir sem sinal |
| Estados · telas do consultor · PC | — | Inventário seção 0 | Carregando, vazio, offline, erro (assistente e cota esgotada), sem permissão (chegou por link), busca sem resultado |

### Celular

| Prancheta | Código | O que mostra |
|---|---|---|
| T-100 · Meu dia · celular | T-100 | Resumo, próxima visita com check-in, "Pede atenção" |
| T-101 · Carteira · celular | T-101 | Cartões com nota, semáforo por área em selos com palavra, visita e renovação |
| T-102 · Agenda · mês · celular | T-102 | Mês com visitas e prazos, dia selecionado com "fora da frequência" |
| T-104 · Visita · 1 check-in GPS + km inicial | T-104 | Faixa offline, GPS dentro da fazenda, km inicial e foto do painel (na fila), botão de 72 px |
| T-104 · Visita · 2 roteiro | T-104 | Progresso, item com **Ok / Atenção / Problema**, fotos, observação, voz e **Gerar ação** |
| T-104 · Visita · 3 lançamento de campo pela voz + áudio | T-104 | Lançamento pelo consultor, **rascunho pela voz para confirmar**, áudios no aparelho, gravando |
| T-104 · Visita · 4 check-out + km final | T-104 | Resumo, km final (172 km), foto obrigatória, relatório fica em rascunho |
| T-105 · Relatório de visita · rascunho · celular | T-105 | Rascunho por IA, roteiro, recomendações, salvar/entregar |
| T-106 · Alertas · tratar · celular | T-106 | Lista e gaveta de baixo com justificativa e gerar ação |
| T-108 · Lançar despesa com foto do recibo · celular | T-108 | Tipo, visita, valor, foto do recibo, total do mês |
| T-110 · Assistente de IA · celular | T-110 | Conversa, ação para confirmar, cota, voz |
| T-111 · Busca global · celular | T-111 | Resultados por tipo, só online |
| T-112 · Notificações · celular | T-112 | Crítico, conflito, atenção, informativo, canais |
| T-121 · Implantação · 3 Pastos · desenhar/importar · celular | T-121 | Desenhar no mapa baixado (sem sinal), retiro, área ≈ |
| T-121 · Implantação · 4 Lotes em massa · celular | T-121 | Um lote por vez, pasto ocupado bloqueado, era ≈, raça |
| T-107 · T-109 · T-113 · T-120 · celular | T-107, T-109, T-113, T-120 | Quatro telas lado a lado: validar ações, trilha, previsão por mês, novo cliente com duplicado |

## 2. Paridade: componente atual → prancheta

| Componente atual | O que foi preservado | Onde |
|---|---|---|
| `src/features/pastures/components/PastureImportacaoPage.tsx` | Enviar arquivo (e trocar); retiro padrão opcional; lista de polígonos com **nome editável, retiro por pasto e capacidade (UA)**; marca de pasto sem retiro; **separação inteligente por retiro** (grupo pelo começo do nome, exemplos, retiro existente **ou** criar novo, "Pular", "Aplicar", reaproveitar retiro em nova tentativa); mapa de pré-visualização com seleção (só no PC; no celular aviso); **pula pastos que já existem** com os nomes; "Salvar" exige todos com retiro e internet; "Cancelar"; aviso de arquivo inválido entra no estado de erro | T-121 · 3 Pastos · importar KML · PC; T-121 · separar por retiro (modal); T-121 · 3 Pastos · celular |
| `src/features/herd/components/BulkLotForm.tsx` | Várias linhas: nome, quantidade, pasto (ocupado aparece bloqueado com o lote), categoria (lista padrão), sexo, peso médio, suplemento ou nenhum; remover linha; **"adicionar mais uma linha"**; aviso de nome repetido; erro "pasto já escolhido na linha N"; **"Salvar todos os lotes (N)"**; salvo no aparelho sem sinal | T-121 · 4 Lotes · cadastro em massa · PC; T-121 · 4 Lotes em massa · celular |

Acréscimos pedidos pela tarefa (não existem hoje): **era (mês/ano) estimada** e **raça** por lote; KMZ/GeoJSON na importação; aba "Desenhar no mapa" e "Digitar sem mapa".

## 3. Componentes novos (desenhados dentro das telas, sem prancheta separada)

| Componente | Onde aparece | Regra |
|---|---|---|
| Linha de cliente da carteira (nota + 5 áreas com ícone e palavra) | T-101 | Área em coluna fixa de 76 px; cliente em risco com fundo `status-danger-soft` |
| Grade da semana e grade do mês da agenda | T-102 | Visita = traço verde; prazo de entrega = âmbar com "!" |
| Mapa de roteiro com ordem numerada | T-103 | Base quadrada, visitas em círculo numerado, "só online" |
| Gaveta "tratar alerta" (PC) e gaveta de baixo (celular) | T-106 | Justificativa obrigatória; ação nasce com a origem |
| Bloco "sugerido por IA · confira" | T-105, T-110 | Faixa `status-info`, aceitar/descartar; ação sugerida com borda tracejada |
| Item do roteiro com 3 estados (Ok/Atenção/Problema) | T-104 | Segmentado de 48 px, fotos com selo da fila, voz + Gerar ação |
| Cabeçalho da visita + barra da visita (Roteiro, Lançar, Áudio, Check-out) | T-104 | Faixa de sincronização do campo logo abaixo |
| Assistente em etapas de 8 passos (implantação) | T-121 | Reusa o "assistente em etapas" da página 01; no celular vira barra de 8 traços |

## 4. Conflitos

1. **Era e raça não existem no cadastro em massa atual**; foram acrescentadas na implantação (D-312).
2. **KMZ/GeoJSON**: o componente atual só lê KML; o inventário pede os três. Desenhei "Aceita KML, KMZ e GeoJSON".
3. **Importação exige internet** hoje, mas a implantação precisa funcionar sem sinal (D-311). Desenhei: desenhar e digitar funcionam offline; salvar o importado precisa de internet → **resolvido (seção 35):** o importado fica guardado no aparelho e é salvo quando conectar.
4. **Nota de cliente em implantação**: mostrei "sem base ainda" (D-043) → **resolvido (D-874):** nota só depois de 30 dias de lançamentos.
5. **Limitação do Paper**: rótulos dos pinos do mapa (T-103) saíram na fonte serifada do SVG; e no protótipo alguns cartões com faixa superior colorida perderam as bordas laterais (T-100). Na implementação, seguir o `DESIGN.md` (borda 1 px + faixa de 3 px).
6. O véu dos modais e as sombras usam os valores `rgba(43,31,20,…)` do `DESIGN.md` seção 6 (não há token para eles).

## 5. Dúvidas para o dono (respondidas pelo dono em 01/12/2026, seção 35 do registro)

| # | Dúvida | Resposta | Aplicado no Paper (página 04) |
|---|---|---|---|
| 1 | Quando começa a nota de cliente novo | **D-874**: só depois de 30 dias de lançamentos; até lá "em implantação · sem base ainda" | T-101 PC: "sem base ainda · 12 de 30 dias" + nota "a nota só aparece depois de 30 dias de lançamentos (D-874)"; T-101 celular: "sem base ainda (12 de 30 dias)" |
| 2 | Raça do lote na implantação | Proposta aceita: pode ficar em branco e ser preenchida depois | Sem mudança |
| 3 | Importar pastos sem internet | Proposta aceita: o importado fica guardado no aparelho | T-121 celular: texto "sem internet, o importado fica guardado no aparelho e é salvo quando conectar" |
| 4 | Foto do painel no check-out | **D-875**: opcional (ajusta D-635) | T-104 check-out: "Foto do painel · Opcional (D-875)"; botão de sair virou "Fazer check-out" (primário, sempre ativo) |
| 5 | Outros lançamentos do consultor na visita | **D-891**: o consultor lança tudo o que o funcionário lança, com o registro de quem lançou | T-104 · 3: os 3 botões (Morte, Pesagem, Pasto) viraram uma grade de 13 atalhos (Distribuição, Nascimento, Morte, Transferência, Pesagem, Desmama, Compra/venda/abate, Estoque, Avaliação de pasto, Chuva, Vedação, Sanitário, Tratos), igual à grade do campo; texto "lançado pelo consultor". Não há T-104 de PC |

Os conflitos 3 e 4 da seção 4 ficam resolvidos por estas respostas.

## 6. O que ficou de fora

- Tema escuro das telas (tokens já existem; não desenhado nesta onda, como nas ondas anteriores).
- Etapas 1, 2, 5, 6 e 7 da implantação (Fazenda, Retiros, Cochos, Estoque, Usuários) não têm prancheta própria: o conteúdo de cada uma aparece resumido no checklist da etapa 8; seguem o mesmo molde das etapas 3 e 4.
- A prancheta de estados cobre Carteira, Meu dia, Assistente e Busca; as demais telas seguem o mesmo padrão.

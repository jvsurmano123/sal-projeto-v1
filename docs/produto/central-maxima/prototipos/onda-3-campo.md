# Onda 3A · App do campo (30/11/2026) · PAUSADA

> Diário da onda 3A dos protótipos da Central Máxima (app do campo, S-04).
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `03 · Campo`.
> **Status:** **pausada pelo coordenador** (a direção de arte vai ser refeita antes de continuar). Nada foi apagado. Nada de código, `DESIGN.md`, inventário ou registro de decisões foi alterado.

---

## 1. Pranchetas prontas

| Prancheta (nome no Paper) | Código | Decisões | O que mostra |
|---|---|---|---|
| T-500 · Grade · capataz · celular | T-500, T-501 | D-842, D-058, D-862, D-856 | Cópia da grade da página 02 (tiles Distribuição, Rebanho, Pasto, Sanitário, Tratos, Ações, Sincronizar, **Como fazer**), faixa "Tudo enviado", botão "Lançar falando" |
| T-500 · Grade · vaqueiro · celular | T-500, T-501 | D-058, D-209 | Rebanho, Pasto, Sanitário, Ações, Sincronizar, Como fazer (precisa de sinal); faixa "Sem sinal · 12 no aparelho" |
| T-500 · Grade · suplementador · celular | T-500, T-501 | D-058 | Distribuição, Batida, Estoque, Ações, Sincronizar, Como fazer; faixa "Enviando 3 de 12…" |
| T-510 · Distribuição · lista de cochos · celular | T-510 (+ resumo da T-512) | D-082, D-083, D-305, D-733, D-857 | Cabeçalho de tela do campo (voltar, título, retiro e dia, atalho "Como fazer"); faixa offline; **Rota de hoje 4 de 9** com barra empilhada (enviados × no aparelho × faltam); cocho a fazer com a **instrução em sacos** (9 sacos · 225 kg · 2 dias, PAN 180 g/cab/dia); cocho **"sem plano"** com aviso de que o consultor foi avisado; feitos hoje com os três selos: **Falha · ver** (perigo), **No aparelho** (neutro, D-857), **Enviado** (ok) |

Ajustes feitos nas cópias da página 02: cores fixas (hex) da faixa de sincronização e dos contadores trocadas pelos tokens `--status-*`, `--destructive` e `--primary-foreground`. Os ícones SVG copiados ainda têm traço `#2B1F14` (= `--foreground`), herdado da página 02.

## 2. Paridade: componente atual → prancheta

| Componente atual | Onde foi coberto | Situação |
|---|---|---|
| `field/LotSelector` (alvo em sacos e kg, status enviado / salvo aguardando / falha, cabeças) | T-510 (cartões de cocho e selos) | **Coberto** |
| `field/RouteProgress` ("N de M", %) | T-510 (resumo "Rota de hoje") | Coberto no resumo; tela T-512 própria **falta** |
| `field/CacheStatus` (online/offline, pendentes, falhas, forçar envio) | Faixa T-501 nas grades e na T-510 | Parcial: "forçar envio" e o detalhe das falhas vão para a T-592 (**falta**) |
| `field/RetiroSelector` ("Selecione o setor", N alvos por retiro, "nenhum retiro disponível") + modal "Confirmar início" | — | **Falta** |
| `field/FulfillmentForm` (meta × no cocho em sacos, suplemento, cabeças, qualidade do cocho boa/ruim, tem reservatório, sacos antes/colocou no reservatório, quantidade no cocho, observação, GPS de auditoria, aviso de bloqueio sem peso do saco, "Concluir abastecimento") | T-511 | **Falta** |
| `field/RetroactivePanel` (só admin, switch, data do abastecimento) | T-513 (âmbar, D-855) | **Falta** |
| `field/ProntoParaCampoPage` + `CardProntoParaCampo` | T-502 | **Falta** |
| `transfers/**` (origem → destino → revisão → resultado; lote inteiro, vários pastos, outro retiro com aprovação; pasto bloqueado; somar ao lote; resultado salvo / aguardando aprovação / envio não confirmado / erro) | T-543 | **Falta** |
| `herd/BirthFormModal` (data não futura, pasto, raça + sexo + quantidade por linha, observações) | T-541 | **Falta** |
| `mortality/DeathFormModal` (lote, raça, sexo, quantidade ≤ disponível, data, causa Doença/Acidente/Predador/Desnutrição/Velhice/Outros + texto, observações) | T-542 | **Falta** |
| `supplements/FabricacaoPage` (suplemento, sacos pela fórmula, ingredientes com saldo e "insuficiente", observação, resumo, registrar N sacos, ficha PDF, estado do envio) | T-520 | **Falta** |
| `supplements/EstoquePage` (entrada: quantidade e observação; ajustar saldo: novo saldo e motivo, precisa de internet) | T-530, T-532 | **Falta** |
| `pendencias/**` (fila na ordem de envio, tentar de novo, corrigir, descartar com dependentes, exportar, assumir lançamentos sem dono, aviso de muitos acumulados, conflito "o lote mudou") | T-592 | **Falta** |
| `pastures/PastureEvaluationEntryForm` (gramínea, altura, infestação 0–5, perfil de invasoras, cocho, aguada, tipo e condição da cerca, agricultura e cultura) | T-550 | **Falta** |

## 3. Componentes novos (desenhados na T-510)

| Componente | Regra |
|---|---|
| Cabeçalho de tela do campo | 60 px, voltar 48 px, título 18 px 600 + contexto (retiro · dia), atalho "Como fazer" 48 px à direita, traço inferior de 2 px `foreground` |
| Cartão de cocho a fazer | Borda 2 px `foreground`; pasto 18 px 600; lote · cabeças; suplemento; **instrução em sacos 32 px 700** + kg e dias; rodapé com g/cab/dia do PAN e "Lançar ›" |
| Cartão de cocho "sem plano" | Borda tracejada, "sem plano" no lugar do número, aviso âmbar com o que fazer |
| Linha de cocho feito | 64 px, selo à direita: Falha · ver / No aparelho / Enviado |
| Resumo da rota | "N de M" 24 px tabular, barra empilhada de 12 px e legenda com quadrado + palavra |

## 4. O que falta (não começado por causa da pausa)

Menu ☰ (Pronto para o campo, Pendências, Trocar retiro, Tema, Sair); T-501 com todos os estados (incluindo "2 com problema", conflito e o aviso forte de dias sem enviar); T-502; T-510 versão tablet e escolha de retiro; T-511; T-512 tela própria; T-513; T-520; T-530 a T-532; T-540 a T-546; T-550 a T-552; T-560; T-570; T-580; T-590; T-591; T-592; estados (carregando, vazio, erro, sem permissão) e prancheta "Componentes novos".

## 5. Conflitos encontrados

1. **A grade da página 02 já trocou o tile POP pelo tile "Como fazer"** (D-862). Não acrescentei outro botão para não duplicar; o POP fica dentro de cada formulário (T-591).
2. **Preço pago na entrada de estoque (D-323) × suplementador não vê R$ (D-054, D-058).** O suplementador lança entrada de insumo, mas não pode ver valores. Proposta: o campo de preço só aparece para dono e gerente.
3. **Formulário atual da distribuição tem "qualidade do cocho", reservatório e observação**, e o D-306 diz que o suplementador só registra a quantidade real, sem motivo. Pela paridade (D-844), esses campos continuam na T-511; o "motivo da divergência" não entra.
4. Nas cópias da página 02, os ícones ainda usam cor fixa no traço (igual ao marrom do texto). Corrigir junto com a nova direção de arte.

## 6. Dúvidas para o dono

1. **Preço na entrada de estoque:** quando a Dona Lúcia (suplementadora) lança a chegada de 40 sacos de sal, ela deve digitar o preço pago? Opções: (a) não aparece para ela, o gerente completa depois; (b) aparece e ela digita, mas não vê o total nos relatórios.
2. **Qualidade do cocho e reservatório:** hoje o app pergunta, em cada cocho, se ele está bom ou ruim e quantos sacos tem no reservatório. Continua perguntando no app novo, ou fica só a quantidade colocada?

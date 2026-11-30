# Onda 3A · App do campo (30/11/2026)

> Diário da onda 3A dos protótipos da Central Máxima (app do campo, S-04).
> Arquivo do Paper: **Central máxima** (`https://app.paper.design/file/01M8P3HZYJBMDDT4JM5XRG7KFN`).
> **Página do Paper:** `03 · Campo`.
> **Base visual:** design system **original** da página `01 · Design system` e cascas da página `02` (decisão do dono ao retomar). As páginas "00 · Direção de arte" e o arquivo "Variacoes design system" **não** foram usados.
> **Status:** concluída para revisão do dono (estados completados no fechamento A, 30/11/2026). Nada de código, `DESIGN.md`, inventário ou registro de decisões foi alterado. Sem git.

Regras aplicadas em todas as pranchetas: tema claro (D-856); celular 360 px; alvos ≥ 48 px (botão principal 72 px, largura cheia); texto ≥ 14 px e, no corpo do campo, 15–18 px; nada em cinza claro (texto secundário vira `--foreground` no sol); cantos retos; selos 3 px; status sempre cor + ícone + palavra; faixa de sincronização (T-501) no topo de toda tela; botão de voz dourado (T-590) no rodapé de todo formulário (D-655); só tokens (`--status-*`, `--primary`, `--input` etc.).

---

## 1. Pranchetas (página `03 · Campo`)

Organização no quadro: linha 1 = casca e sincronização; linha 2 = Distribuição; linha 3 = Batida e Estoque; linha 4 = Rebanho; linha 5 = Pasto, Sanitário, Tratos e Ações; linha 6 = Voz, POP e estados.

| Prancheta | Código | Decisões | O que mostra |
|---|---|---|---|
| T-500 · Grade · capataz · celular | T-500, T-501 | D-842, D-058, D-862 | Grade da página 02 (Distribuição, Rebanho, Pasto, Sanitário, Tratos, Ações, Sincronizar, **Como fazer**), faixa "Tudo enviado", "Lançar falando" |
| T-500 · Grade · vaqueiro · celular | T-500, T-501 | D-058, D-209 | Rebanho, Pasto, Sanitário, Ações, Sincronizar, Como fazer (precisa de sinal); faixa "Sem sinal" |
| T-500 · Grade · suplementador · celular | T-500, T-501 | D-058 | Distribuição, Batida, Estoque, Ações, Sincronizar, Como fazer; faixa "Enviando 3 de 12…" |
| Menu ☰ do campo · celular | — | D-402, D-856 | Pronto para o campo (estado do pacote), Pendências de envio (contador), Trocar retiro, Tema (claro/escuro), Como fazer, **Sair** com aviso de não enviados |
| T-501 · Faixa de sincronização · todos os estados | T-501 | D-733, D-206, D-209, D-855, D-857 | 8 estados: tudo enviado; enviando; sem sinal (neutro); falha; conflito enviado para revisão; muitos acumulados; **aviso forte de 5 dias sem enviar**; modo correção |
| T-502 · Pronto para o campo · celular | T-502 | — | "Ainda não está pronto" + o que falta + **Preparar para o campo**; dados no aparelho (último pacote e contagens); envios pendentes; app offline; app no celular; proteção dos dados (espaço usado + "Proteger dados no aparelho") |
| T-592 · Sincronização e pendências · celular | T-592 | D-206 | Enviar agora; lançamentos antigos sem dono ("Assumir como meus"); fila: falha (tentar de novo / corrigir / descartar), conflito em revisão, na fila, foto só no Wi-Fi; exportar pendências |
| T-592 · Corrigir pendência (2 casos) · celular | T-592 | D-206 | Caso A: editar campos com erro, identificadores só leitura, salvar correção; Caso B: "o lote mudou" (servidor 410 × ajuste 405), aplicar mesmo assim, descartar com aviso de dependentes |
| T-510 · Distribuição · lista de cochos · celular | T-510, T-512 | D-082, D-083, D-305, D-857 | Resumo da rota (4 de 9, barra enviados × no aparelho × faltam); cocho com **instrução em sacos**; cocho **"sem plano"**; feitos com selos Falha · ver / No aparelho / Enviado |
| T-510 · Distribuição · escolher retiro + confirmar · celular | T-510 | D-057 | Retiros com nº de cochos do dia; gaveta "Começar no Retiro Norte?" (9 cochos, 74 sacos) |
| T-511 · Distribuição · lançar · celular | T-511 | D-306, D-655 | Instrução 9 sacos; contador − 7 +; "não precisa explicar a diferença"; cocho bom/ruim; reservatório sim/não + tinha antes/colocou; observação; GPS; voz + "Salvar · 7 sacos" |
| T-512 · Rota do dia · celular | T-512 | — | Paradas na ordem com estado (enviado, falha, no aparelho, **próxima**, a fazer, sem plano) |
| T-513 · Lançamento retroativo · celular | T-513 | D-855, D-710 | Faixa **âmbar** "Modo correção ligado"; painel só admin com switch; "Dia da fazenda em que aconteceu"; explicação das duas datas; "Voltar para hoje" |
| T-510 + T-511 · Distribuição · tablet | T-510, T-511 | D-842 | 1024 px em duas colunas: rota + cochos à esquerda, lançamento à direita |
| T-520 · Batida · celular | T-520 | D-308 | **Aviso de fórmula nova (v4)**; suplemento; sacos a fabricar; ingredientes com saldo e "insuficiente"; adicionar ingrediente; observação; resumo; botão bloqueado com o motivo; ficha da batida em PDF |
| T-530 · Estoque · entrada · celular | T-530 | D-323, D-325, D-054 | Abas Entrada/Baixa/Contagem; insumo + saldo; embalagem (saco 25 kg, big bag, kg) com conversão; **preço pendente** (D-870: a suplementadora lança sem preço); dia; observação (NF) |
| T-531 · Estoque · baixa (confinamento) · celular | T-531 | D-120 | Destino (confinamento, perda, uso na fazenda, outro); confinamento = total do período (de/até); vários insumos |
| T-532 · Estoque · contagem · celular | T-532 | D-326, D-055 | Sistema × contado, diferença, motivo; "bate"; "não contado"; enviar para aprovação; precisa de sinal |
| T-540 · Rebanho · menu · celular | T-540 | D-058 | Nascimento, Morte, Transferência, Pesagem, Desmama e categoria (contador de sugestões), Compra/venda/abate; regra do vaqueiro; lotes do retiro com selos (com problema, não enviado) |
| T-541 · Nascimento · celular | T-541 | D-333 | Dia (não futuro), lote das mães, linhas raça + sexo + quantidade, adicionar raça, total "ao pé · era", observações |
| T-542 · Morte · celular | T-542 | D-334, D-729 | Lote, dia, linha da composição, quantidade com **erro** (passa do lote), causa (lista + **Outra** com texto), foto, observações, botão bloqueado com motivo |
| T-543 · Transferência · 1 origem · celular | T-543 | D-330 | Assistente Origem → Destino → Revisão; busca; pasto selecionado; **pasto bloqueado até**; lote que será transferido |
| T-543 · Transferência · 2 destino · celular | T-543 | D-330, D-331, D-332 | Todos para um pasto / **dividir (parcial)** / outro retiro (aprovação); pasto ocupado → **Juntar ou Separar**; **pasto vedado com aviso**; nome do lote novo; soma 412 de 412 |
| T-543 · Transferência · 3 revisão · celular | T-543 | D-055 | Sai de / vai para / total; aviso vedado; **precisa de aprovação**; salvar no aparelho sem sinal |
| T-543 · Transferência · resultado (4 casos) · celular | T-543 | — | Salva no aparelho; aguardando aprovação; concluída; envio não confirmado (ver pendência); não foi possível (corrigir) |
| T-543 · Transferência · aprovar e alocar · celular | T-543 | D-055 | Capataz do retiro de destino escolhe pastos e quantidades; soma deve fechar; rejeitar com motivo |
| T-544 · Pesagem · celular | T-544 | D-071, D-043 | Peso médio **por linha da composição**; linha em branco fica "sem pesagem"; nº de animais pesados ⚠ |
| T-545 · Compra, venda e abate · abate · celular | T-545 | D-073, D-074, D-055 | Abas Compra/Venda/Abate; linhas que saíram; romaneio (peso vivo, carcaça, rendimento); GTA e **foto do romaneio**; aprovação do dono |
| T-546 · Desmama e mudança de categoria · celular | T-546 | D-070, D-072 | **Sugestões pela idade**; desmama/apartação/categoria; de → para por linha; lote de destino; sem peso |
| T-550 · Avaliação de pasto · celular | T-550 | D-095, D-729 | Condição, capim, altura, infestação 0–5, tipo e % de invasoras, perfil, solo exposto, cupins, erosão, cerca, cocho, aguada, agricultura; **fotos com localização** (enviada, falhou), fila só no Wi-Fi, espaço |
| T-551 · Chuva · celular | T-551 | D-829 | Dia da leitura; mm por pluviômetro com total do mês; "não lido" |
| T-552 · Vedação de pasto · celular | T-552 | D-331 | Pasto, motivo, início e fim, efeito nas contas |
| T-560 · Sanitário do mês · celular | T-560 | D-354 | Por lote: feito; **baixa parcial** (faltam 162); a fazer |
| T-570 · Tratos · baixa · celular | T-570 | D-328 | Operação do plano, planejado × feito, área e quantidade (parcial) |
| T-580 · Ações · celular | T-580 | D-184 | Atrasada / vence em 3 dias / aberta; prazo, prioridade, área, origem, comentários; marcar feita; feitas do mês |
| T-590 · Lançar falando · gravando sem sinal · celular | T-590 | D-656 | Gravando 0:07 (botão de parar), onda, aviso offline "vira rascunho quando conectar", áudios guardados |
| T-590 · Lançar falando · rascunho para conferir · celular | T-590 | D-656 | "Preenchido pela voz · confira", transcrição, ouvir áudio, campos marcados (faixa azul), dia estimado (≈), **Corrigir / Confirmar** |
| T-591 · POP · celular | T-591 | D-600 a D-603, D-862 | Vídeo, passos, **Li e entendi**, confirmar leitura; estado sem sinal |
| Estados do campo · celular | — | Inventário seção 0, D-058, D-857 | 8 estados (concluída no fechamento A, 30/11/2026; prancheta em x 1320, y 6600): 1 carregando; 2 vazio; 3 offline (o que funciona e o que não); 4 erro; **5 sem permissão** (Estoque aberto por link: explica e volta ao início); **6 capataz sem retiro** (avisar o gerente); **7 sem peso do saco** (aviso âmbar + botão principal bloqueado dizendo o que falta); **8 aparelho sem dados** (neutro, leva a "Preparar para o campo") |

## 2. Paridade: componente atual → onde ficou

| Componente atual | Prancheta | Situação |
|---|---|---|
| `field/FieldModePage` (setor, confirmar início, "operação em progresso N/M", aguardando envio) | T-510 escolher retiro + confirmar, T-510, T-512 | Coberto |
| `field/RetiroSelector` (setor, N alvos, nenhum retiro) | T-510 escolher retiro; Estados · capataz sem retiro | Coberto |
| `field/LotSelector` (alvo sacos/kg, enviado / salvo aguardando / falha, cabeças) | T-510, T-512 | Coberto |
| `field/FulfillmentForm` (meta × cocho, suplemento, cabeças, qualidade do cocho, reservatório antes/colocou, quantidade, observação, GPS, bloqueio sem peso do saco, concluir) | T-511, tablet; Estados · sem peso do saco | Coberto |
| `field/RouteProgress` | T-510 (resumo), T-512 | Coberto |
| `field/RetroactivePanel` (só admin, switch, data) | T-513 (âmbar) | Coberto |
| `field/CacheStatus` (online/offline, cache, pendentes, falhas, forçar envio) | T-501, T-592 ("Enviar agora") | Coberto |
| `field/ProntoParaCampoPage` + `CardProntoParaCampo` | T-502; menu ☰; Estados · aparelho sem dados | Coberto |
| `transfers/TransferWizardPage`, `TransferStepper`, `OriginStep`, `DestinationStep`, `ReviewStep`, `PastoSelector`, `PastoCard` (bloqueado), `DestinationRow` (nome do lote, somar ao lote), `QuantityInput`, `RetiroSelector`, `TransferSummary` | T-543 (1, 2, 3) | Coberto |
| `transfers/TransferResult` (concluída, aguardando aprovação, salva, envio não confirmado, erro) | T-543 resultado | Coberto |
| `transfers/TransferApprovals` + `AllocationModal` (aprovar, rejeitar com motivo, alocar com soma) | T-543 aprovar e alocar | Coberto no campo; a tela de gestão é T-403 (outra onda) |
| `herd/BirthFormModal` | T-541 | Coberto |
| `mortality/DeathFormModal` (lote, raça, sexo, quantidade ≤ disponível, data, causa + detalhe, observações) | T-542 | Coberto (raça e sexo dentro da "linha da composição", com "não informar") |
| `mortality/DeathHistoryTab` | — | Fica no histórico de eventos T-215 (outra onda) |
| `supplements/FabricacaoPage` (suplemento, fórmula, ingredientes com saldo, insuficiente, observação, resumo, registrar N sacos, ficha PDF, estado do envio, offline) | T-520 | Coberto |
| `supplements/EstoquePage` (entrada, ajustar saldo com motivo, precisa de internet) | T-530, T-532 | Coberto; gráficos, histórico de batidas e cadastro de insumos ficam no PC (T-250, outra onda) |
| `pendencias/PendenciasPage` (fila, tentar de novo, corrigir, descartar com dependentes, exportar, assumir sem dono, muitos acumulados, erro de leitura) | T-592; T-501 estado 6; Estados · erro | Coberto |
| `pendencias/CorrigirPendenciaDialog` (campos, lote mudou, só leitura, não corrigível) | T-592 corrigir (casos A e B) | Coberto |
| `pendencias/ContadorPendencias` | Faixa T-501, menu ☰ | Coberto |
| `pastures/PastureEvaluationEntryForm` (gramínea, altura, infestação, perfil, cocho, aguada, cerca tipo/condição, agricultura/cultura) | T-550 | Coberto; campos novos do D-095 acrescentados |

## 3. Componentes novos

| Componente | Regra |
|---|---|
| Cabeçalho de tela do campo | 60 px; voltar 48 px; título 18 px 600 + contexto; atalho "Como fazer" 48 px; traço inferior 2 px `foreground` |
| Cartão de cocho (a fazer / sem plano) e linha de cocho feito | Instrução em sacos 32 px 700; "sem plano" tracejado + aviso âmbar; selos Falha · ver / No aparelho / Enviado |
| Resumo da rota | "N de M" + barra empilhada de 12 px + legenda |
| Contador grande (− N +) | 72 px, botões de 72 px |
| Escolha em blocos (Bom/Ruim, Sim/Não, causas) | 48–56 px; escolhido = `primary` com ✓ ou `foreground` invertido |
| Número com unidade | 52–56 px, sufixo em `secondary`; vazio tracejado = "sem pesagem / não lido" |
| Rodapé do formulário de campo | Voz dourada 60 px + botão principal 72 px; desabilitado tracejado dizendo o que falta |
| Assistente em etapas (campo) | Círculos 28 px numerados/✓ + linha; dica da etapa abaixo |
| Cartão de resultado | Faixa superior 3 px na cor do status + ícone + título + ação |
| Campo preenchido pela voz | Fundo `status-info-soft` + traço 3 px `status-info` |
| Linha de pendência | Selo de estado + ações (tentar de novo, corrigir, descartar) |

## 4. Conflitos

1. A grade da página 02 trocou o tile POP pelo tile "Como fazer" (D-862). Mantive assim; o POP abre de dentro dos formulários (T-591) e do atalho "?" no cabeçalho.
2. **Preço pago (D-323) × suplementador sem R$ (D-054).** Desenhei o campo só para dono/gerente, → **resolvido (D-870):** sem preço no campo; preço pendente até o gerente ou dono completar.
3. **D-306 × formulário atual:** o app pede qualidade do cocho, reservatório e observação. Mantive por paridade; o "motivo da divergência" não existe.
4. **Contagem de estoque precisa de internet hoje** (o app atual avisa isso). Mantive o aviso; o resto do campo funciona sem sinal.
5. Inventei, marcado ⚠: "nº de animais pesados" na pesagem e o destino "Uso na fazenda" na baixa de estoque.
6. Os ícones copiados da página 02 nas grades T-500 ainda têm traço com cor fixa (= `--foreground`).
7. **O MCP do Paper desconectou no fim da sessão.** Resolvido no **fechamento A (30/11/2026)**: (a) ✅ os 4 estados que faltavam (sem permissão, capataz sem retiro, sem peso do saco, aparelho sem dados) foram desenhados na prancheta "Estados do campo", que agora tem os 8; o texto do estado 1 (carregando), que estava cortado, foi corrigido; (b) ✅ a prancheta foi movida para x 1320, y 6600 (linha 6, ao lado do POP); (c) ✅ os indicadores "trabalhando" desta página foram liberados; (d) pendente: conferir com screenshot as últimas correções de texto de T-590 rascunho, T-580 e T-560 (não fazia parte do fechamento A).

## 5. Dúvidas para o dono (respondidas pelo dono em 01/12/2026, seção 35 do registro)

| # | Dúvida | Resposta | Aplicado no Paper (página 03) |
|---|---|---|---|
| 1 | Preço na entrada de estoque | **D-870**: a suplementadora lança só a quantidade; o preço fica pendente até o gerente ou o dono completar | T-530: campo de preço some; bloco "Preço — pendente" com a explicação |
| 2 | Qualidade do cocho e do reservatório | **D-871**: opcional, como "reportar problema no cocho" | T-511 (celular) e T-510+T-511 (tablet): "Como está o cocho? Bom/Ruim" virou o botão "Reportar problema no cocho" (só se houver); exemplo da observação ajustado |
| 3 | Pesagem com amostra | **D-872**: informa quantos animais foram pesados | T-544 já pedia "Quantos animais pesou? (amostra)"; mantido |
| 4 | Destinos da baixa de estoque | **D-890**: sem lista de destinos; motivo escrito obrigatório para todos os casos, inclusive confinamento | T-531: saíram "Para onde foi?" (Confinamento, Perda/avaria, Uso na fazenda, Outro), o aviso do confinamento e o período de/até; ficam insumos, quantidade, "Dia da baixa" e "Motivo (obrigatório)" com exemplos ("Confinamento de 01/11 a 15/11", "Sacos molhados na chuva") |
| 5 | Contagem de estoque sem sinal | **D-873**: funciona sem internet e é enviada depois; o ajuste continua indo para a aprovação | T-532: aviso "Funciona sem sinal…"; quadro de estados (offline) deixou de listar a contagem como "só online" |

**Resolvida em 01/12/2026 (seção 35.1, D-890).** Consequência registrada no D-890: o consumo do confinamento não sai separado automaticamente até a integração com o MaxSync (onda 2).

## 6. O que ficou de fora

- Telas de gestão ligadas ao campo (aprovações T-403, históricos T-215, estoque no PC T-250): outras ondas.
- Tema escuro do campo: não desenhado (padrão é claro, D-856).
- Compra e Venda aparecem só como abas na T-545 (o conteúdo desenhado é o Abate, que tem mais campos); seguem o mesmo padrão de linhas + peso + GTA.

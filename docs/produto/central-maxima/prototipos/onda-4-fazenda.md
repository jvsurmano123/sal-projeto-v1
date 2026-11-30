# Onda 4C · Fazenda (dono e gerente) e acesso · diário

> **Paper:** arquivo **"Central máxima"**, página **`08 · Fazenda e acesso`**.
> **Base:** design system original (página `01 · Design system`) e cascas S-03 da página `02 · Cascas e navegação`. Não foi usada a página "00 · Direção de arte" nem o arquivo "Variacoes design system".
> **Status:** desenhado em 30/11/2026. Nada de código, `DESIGN.md`, inventário ou registro de decisões foi alterado. Sem git.

## Como a página está organizada

Cada linha do quadro é uma tela: **PC à esquerda (x = 0)**, **celular ao lado (x = 1520)** e, quando existe, **modal, gaveta ou menu aberto mais à direita**.
As duas pranchetas "Base · moldura S-03…" no topo (y = −1400) são cópias limpas das cascas da página 02, sem item ativo, usadas para montar as telas. **Não são telas.**

## Prancheta → código → decisões

| Prancheta | Código | Decisões | O que mostra |
|---|---|---|---|
| T-400 · Home = PBC · PC · dono (admin, vê R$) | T-400 | D-162, D-166, D-608, D-611, D-054 | Faixa "Para você" (3 aprovações, entrega nova, ações vencidas), previsão de chuva 15 dias + máx/mín, cotações (boi, garrote, milho, ureia) só para quem vê R$, PBC completo (veio da página 05, sem visões internas), comentários da consultora e entregas recebidas |
| T-400 · Home = PBC · celular · dono | T-400 | D-865, D-166 | Saudação com tempo e boi, "Para você" em 3 linhas, chuva 15 dias, 4 indicadores (um estimado, tracejado), cotações em uma linha, "Ver o PBC completo" |
| T-403 · Aprovações pendentes · PC · dono | T-403 | D-055, D-058, D-331 | Filtros por tipo, transferência (solicitante, origem/pasto/lote, cabeças, destino "seu retiro", motivo), venda de animais (com R$), ajuste de estoque, rejeição com motivo obrigatório aberta, aviso "responder precisa de internet" |
| T-403 · Aprovar e alocar (modal) · PC | T-403 | D-055, D-331 | A receber × falta alocar, lote de origem, pastos de destino com cabeças, remover, "+ Adicionar pasto de destino", aviso de pasto vedado, confirmar desligado enquanto faltar alocar |
| T-403 · Aprovações · celular · dono | T-403 | D-865 | Aba Aprovações ativa, cartões com Rejeitar / Aprovar e alocar (48 px) |
| T-406 · Equipe e permissões · PC · dono | T-406 | D-053, D-057, D-058, D-716, D-314 | Busca, filtros, tabela (pessoa com celular, papel editável, retiros do capataz com chips + "Vincular retiro", exceções, situação), consultora da Máxima só leitura, convite pendente com copiar/revogar |
| T-406 · Permissões de uma pessoa (gaveta) · PC | T-406 | D-716, D-058 | Lista da matriz padrão com liga/desliga, exceção destacada ("Voltar ao padrão"), auditoria, Remover da fazenda |
| T-406 · Convidar pessoa (modal) · PC | T-406 | D-053, D-314, D-057 | Papel, validade (1/7/30; admin só 1 dia), celular obrigatório para admin/gerente/capataz, retiros do capataz, convite criado com link + Copiar, Enviar por WhatsApp |
| T-406 · Equipe e permissões · celular (via Mais) | T-406 | D-865 | Lista por pessoa, retiros do capataz como chips de 32 px, convite pendente |
| T-411 · Histórico de distribuições · PC · dono | T-411 | D-210, D-336 | Período, retiro, busca, resumo (pastos atendidos, lançamentos, sacos), pastos sem distribuição, tabela com seleção em massa e excluir (só admin), situação de envio (enviado / aguardando envio neutro / com problema), total |
| T-411 · Exportar (menu aberto) · PC | T-411 | D-210 | Auditoria (PDF), Desvios (PDF), Planilha (XLSX), com descrição, período e estado "gerando" |
| T-411 · Histórico de distribuições · celular | T-411 | — | Resumo, aviso de pastos sem distribuição, cartões (pasto, retiro, data, sacos, cocho, sobra antes, excluir) |
| T-401 · Entregas recebidas · PC · dono | T-401 | D-173, D-641 | Filtros por tipo, lista com estado (nova não aberta, lida, v2 vigente), prévia com comentário da consultora, Abrir / PDF e **nota rápida 1–5** (T-409) |
| T-402 · Ações · PC · dono | T-402 | D-184 | Abertas / minhas / esperando validação / concluídas, origem, área, responsável, prazo (vencida em vermelho), prioridade, Marcar feita, Desfazer |
| T-402 · Ações · celular | T-402 | D-865 | Aba Ações ativa, cartões com "Marcar como feita" de 48 px |
| T-409 · Avaliação NPS trimestral (folha sobre o Início) · celular | T-409 | D-641, D-642 | Folha de baixo com 0–10 (48 px), comentário opcional (texto ou áudio), Enviar / Agora não, aviso de que a consultora não vê |
| T-404 · Revisões de sincronização · PC · dono | T-404 | D-206, D-207 | Lista de conflitos (lote, batida, estoque), comparação A × B, estado antes, impacto, 3 decisões, registro de quem resolveu |
| T-405 · Estoque e próximas compras · PC · dono | T-405 | D-111, D-115, D-054 | Próximas compras (data limite, quantidade, ≈ R$, dias que dura), saldos com uso por dia e custo médio, regra para quem não vê R$ |
| T-407 · Documentos e dossiê · PC · dono | T-407 | D-614, D-618 | Cofre com tipo, validade e situação (vence, em dia, vencido), documento ligado a evento, montar dossiê (período, seções, gerar PDF) |
| T-408 · Linha do tempo da fazenda · PC · dono | T-408 | D-604 | Filtros por tipo e período, feed por dia (chuva, pedido, ação validada, entrega, mortes em revisão) |
| T-410 · Central de ajuda · PC · dono | T-410 | D-802 | Busca, 4 temas (inclui vídeos só online), perguntas frequentes, "fale com a sua consultora" (sem suporte no app) |
| T-401 · T-404 · T-405 · T-407 · T-408 · T-410 · celular | T-401, T-404, T-405, T-407, T-408, T-410 | D-865 | Conteúdo de celular de cada uma, para entrar na casca S-03 (cabeçalho, faixa de pendências e barra inferior iguais às outras telas) |
| T-001 a T-009 · Acesso e conta · celular | T-001 a T-009 | D-314, D-832, D-740, D-053, D-215, D-402, D-729, D-717, D-845 | Ver tabela abaixo |

### Telas de acesso (prancheta "T-001 a T-009 · Acesso e conta · celular")

| Cartão | Código | O que mostra |
|---|---|---|
| Entrar com celular | T-001 | Número com +55, "Receber código", "Entrar com e-mail (conta antiga)", "Peça um convite" |
| Código recebido | T-001 | 6 caixas, reenviar com contagem, "mandar por SMS", erro de código |
| Entrar com e-mail (migrados) | T-002 | E-mail, senha com mostrar, esqueci a senha, aviso de que o celular será pedido |
| Cadastrar celular (1º acesso) | T-003 | Confirmação do número, erro de validação com como resolver, "fazer depois" |
| 2FA da equipe Máxima | T-004 | Código do autenticador, confiar no aparelho, QR e códigos de reserva no primeiro uso |
| Aceitar convite | T-005 | Quem convidou, fazenda, papel e retiro, validade e número, aviso "já está em outra fazenda" |
| Termo de uso e dados anonimizados | T-006 | ✅ Resumo, link do termo (versão 3 · 01/11/2026), aceite obrigatório marcado + autorização de dados anonimizados (pode mudar no perfil), registro de quem aceitou, versão, data e hora; Aceitar e continuar / Agora não (sair) |
| Perfil e preferências | T-007 | ✅ Avatar e papel, tema (claro/escuro/aparelho), fotos só no Wi-Fi, avisos, agentes conectados; bloco **"Sair com 4 lançamentos não enviados"** (paridade `useSair`: aviso, caixa "Entendo que 4 lançamentos serão perdidos", Ver pendências, Exportar pendências); "Enviar agora" e "Sair da conta" desligado até marcar o aviso |
| Agentes conectados | T-008 | ✅ Agente autorizado com selo Ativo, data e último uso, permissões (lê / lança / não vê R$ nem aprova), "Ver o que ele fez (38)", Revogar, aviso de que o já lançado fica marcado "via agente"; Conectar um agente (onda 2) |
| Sessão expirada (complemento) | T-009 | ✅ "21 dias sem internet", 12 lançamentos guardados (offline neutro), aviso ⚠ a confirmar com D-209, **Tentar de novo** + **Exportar pendências (12)** |
| Sem fazenda · colar convite ou peça um convite (complemento) | T-009 | ✅ Campo "Link ou código do convite", bloco "Não tem convite?" (peça ao dono ou à consultora; pedir pelo WhatsApp da Máxima), Usar convite / Sair; "criar fazenda" removido (D-845) |

Os cinco cartões acima foram desenhados no **fechamento B (30/11/2026)** dentro da mesma prancheta "T-001 a T-009 · Acesso e conta · celular", copiando o cartão do T-005 (mesmo logo original, tipografia e botões de 48 px). Os outros estados de T-009 (convite vencido etc.) continuam os da página 02.

### Login no PC (T-001) · fechamento B

Prancheta **"T-001 · Entrar com celular · PC"** (1440 × 900): à esquerda, selo original da Máxima sobre `--foreground` (regra da marca: o "M" creme não vai sobre fundo claro), sobretítulo "Central Máxima", frase em Newsreader 48 e texto curto; à direita, o mesmo cartão do T-001 do celular, centralizado (400 px) sobre `--secondary`.

## Paridade (D-844): tela atual → onde foi coberto

| Componente atual | O que tem hoje | Onde está |
|---|---|---|
| `approvals/ApprovalsPage` + `transfers/TransferApprovals` | Título e subtítulo; carregando; aviso offline "As aprovações precisam de internet"; vazio "Nenhuma transferência aguardando sua aprovação"; cartão com solicitante e data, origem (retiro, pasto, lote), cabeças, destino "Seu Retiro"; Rejeitar com motivo obrigatório (Voltar / Confirmar rejeição); Aprovar; pedido some quando a quantidade não existe mais | T-403 PC e celular; offline e vazio no quadro de estados; aviso de quantidade na nota de paridade da prancheta |
| `transfers/modals/AllocationModal` | Total a receber × pendente, lote de origem, linhas de pasto de destino com quantidade, adicionar pasto, confirmar alocação | T-403 · Aprovar e alocar (modal) |
| `users/UsersPage` | Título, subtítulo, carregando ("Sincronizando equipe…"), erro com "Tentar novamente", vazio "Sua equipe parece estar vazia", offline | T-406 + quadro de estados |
| `users/TeamTable` e `TeamCard` | Busca por nome ou cargo, colaborador com "(Você)", troca de cargo por menu, status ATIVO, remover com confirmação | T-406 PC (tabela) e celular (lista); remover na gaveta de permissões |
| `users/RetiroManager` | Retiros do capataz como chips com remover, "Vincular a…" | T-406 PC (coluna Retiros) e celular (chips); também no convite |
| `users/InviteSection` | Cargo, validade (1, 7, 30 dias; admin só 1 dia), e-mail obrigatório para admin/capataz/controller, gerar convite, link + copiar, convites ativos com criado/expira e revogar | T-406 · Convidar pessoa (modal) e linha "convite pendente" da tabela (o e-mail vira celular, ver dúvida 1) |
| `users/RoleBadge` | Administrador, Controller, Capataz Geral, Vaqueiro, Salgador, Visualizador | Papéis com os nomes do D-053 (Dono/admin, Gerente, Capataz, Vaqueiro, Suplementador, Só leitura). Ver conflito 1 |
| `auth/LoginForm` | E-mail e senha, "Acessar painel", "Cadastre sua fazenda" | T-002 (e-mail dos migrados); T-001 (celular); "cadastre" vira "Peça um convite" (D-845) |
| `auth/SignupForm` | Criar conta ou aceitar convite, nome, e-mail, senha, nome da fazenda, "Confirme seu e-mail" | Cadastro aberto desativado (D-845): T-009 "peça um convite" (página 02) e T-005 aceitar convite |
| `auth/ConvitePage` | Aceita convite logado; "Você já faz parte de uma fazenda"; "Convite aceito! Abrindo a fazenda…"; erro | T-005 (com o aviso de outra fazenda); convite vencido na página 02 |
| `auth/SemFazenda` | Olá, criar fazenda **ou** colar link/código do convite | T-009 complemento (colar convite); criar fazenda removido por D-845 |
| `auth/SessaoExpirada` | Mensagem dos dias offline, Tentar de novo, Exportar pendências | T-009 complemento + cartão da página 02 |
| `auth/hooks/useSair` | Aviso de lançamentos não enviados, caixa "Entendo que N serão perdidos", Ver pendências, exportar | T-007 (bloco "Sair com pendências") |
| `auth/RequireRole` | Bloqueio por papel | Quadro de estados: "sem permissão" (gerente sem aprovar, capataz em Equipe) |
| `reports/ReportsPage` | Título "Histórico", carregando, sincronizando, "Dados desatualizados" + atualizar, busca com espera, selecionar tudo no filtro, excluir em massa e um a um (só admin), vazio "Nenhum histórico encontrado para este período" | T-411 PC e celular + quadro de estados |
| `reports/DistributionFilters` | Período e retiro | T-411 filtros |
| `reports/StatCards` | Pastos atendidos, frequência (registros de auditoria) | T-411 resumo |
| `reports/PastureStatus` | Pastos não atendidos / "todos atendidos" | T-411 (faixa "3 pastos sem distribuição") |
| `reports/DistributionTable` e `DistributionCard` | Data, pasto, retiro, sacos, qualidade do cocho (boa/ruim/N/A), sacos no cocho antes, localização, excluir com confirmação | T-411 tabela (PC) e cartões (celular) |
| `reports/ExportPanel` | Auditoria (PDF), Desvios (PDF), Planilha (XLSX), desligado sem registros, "gerando" | T-411 · Exportar (menu aberto) |

## Componentes novos (desenhados na própria página, dentro das telas)

| Componente | Onde | Observação |
|---|---|---|
| Faixa "Para você" (3 colunas com cor de status à esquerda) | T-400 PC e celular | Resume aprovações, entrega nova e ações; cada coluna é um atalho |
| Barras de chuva de 15 dias | T-400 | Série 3 (ardósia) da paleta de gráficos, com maior chuva e máx/mín |
| Bloco de cotações | T-400 | Linha por produto, variação com seta e palavra de cor; some para quem não vê R$ |
| Barra de seleção em massa (fundo `foreground`) | T-411 | Aparece só para o admin quando há linhas marcadas |
| Comparação de conflito A × B com escolhas | T-404 | Usa a cor de conflito (ameixa) |
| Lista de permissões com exceção destacada | T-406 gaveta | Exceção em `status-warning-soft` + "Voltar ao padrão" |
| Escala NPS 0–10 em botões de 48 px | T-409 | Folha de baixo |

Não foi preciso uma prancheta "Componentes novos" separada: todos estão desenhados no contexto e seguem os tokens da página 01.

## Estados (carregando, vazio, offline, erro, sem permissão)

Reaproveitados os estados transversais da página 02 ("Estados transversais · aplicados à página do cliente") e os de acesso (T-009). Nas telas desta onda os estados estão escritos nos próprios desenhos: aprovações offline ("Responder precisa de internet"), aguardando envio neutro, conflito em revisão, documento vencido, ajuda sem sinal, botão desligado com o que falta ("Confirmar alocação · falta 6"), rejeição sem motivo.

✅ **Fechamento B (30/11/2026):** prancheta **"Estados · Fazenda e acesso (carregando · vazio · offline · erro · sem permissão)"** com 10 casos, textos do app atual (paridade):

| Caso | Tela | O que mostra |
|---|---|---|
| Carregando | T-403 | Skeleton com a forma do cartão de aprovação |
| Vazio | T-403 | "Tudo respondido" · "Nenhuma transferência aguardando sua aprovação" + ver respondidas |
| Offline | T-403 | "As aprovações precisam de internet"; pedidos visíveis, Rejeitar/Aprovar desligados |
| Erro | T-406 | "Não deu para carregar a equipe" + Tentar novamente |
| Sem permissão | T-406 por link (capataz) | "Esta área é do dono" + Voltar ao início (item some do menu) |
| Vazio | T-411 | "Nenhuma distribuição neste período"; Exportar desligado sem registros |
| Dados antigos | T-411 | "Dados desatualizados · 3 h" + Atualizar; "Sincronizando…" |
| Só leitura | T-403 (gerente) | Venda só o dono aprova; botões não aparecem (D-058) |
| Offline | T-001 | Primeiro acesso precisa de sinal; botão tracejado "espere o sinal" |
| Erro | T-001 (código) | Muitas tentativas erradas, esperar 10 min |

## Conflitos encontrados

1. **Nomes dos papéis.** O app hoje usa "Controller", "Capataz Geral", "Salgador" e "Visualizador"; o D-053 usa Gerente, Capataz, Suplementador e Só leitura. Usei os do D-053. Falta confirmar que "Controller" = Gerente.
2. **Convite por e-mail × celular.** Hoje o convite de admin/capataz/controller exige e-mail; o D-314 diz que o funcionário entra pelo celular. Desenhei o convite com **celular obrigatório** para admin, gerente e capataz. ⚠ a confirmar.
3. **Dados apagados depois de muitos dias offline.** O `SessaoExpirada` atual apaga os dados do aparelho depois de um limite de dias; o D-209 diz "sem limite de dias offline". Mantive o aviso de apagar (paridade) marcado "⚠ a confirmar com D-209".
4. **Criar fazenda na tela "Sem fazenda".** Existe hoje; o D-845 tira o cadastro aberto. Desenhei sem o botão de criar fazenda.
5. **Ícone ativo da barra inferior.** Nas bases usadas, o item ativo do menu/barra marca o traço verde e o texto em negrito, mas o ícone ficou na cor neutra. Diferença pequena em relação à página 02 (lá o ícone ativo é verde); corrigir na implementação.

## Telas que ficaram de fora ou parciais

- ✅ **Quadro de estados dedicado desta onda**: feito no fechamento B (ver "Estados").
- ✅ **T-001 no PC**: feito no fechamento B (prancheta "T-001 · Entrar com celular · PC"). T-002 a T-009 no PC usam o mesmo lado direito trocando só o cartão (não redesenhados).
- **Celulares de T-401, T-404, T-405, T-407, T-408 e T-410**: desenhados como conteúdo numa prancheta conjunta, sem repetir a casca completa (cabeçalho e barra inferior são iguais às outras telas do celular).
- ✅ **T-006, T-007, T-008 e os dois complementos de T-009**: desenhados no fechamento B (30/11/2026). A prancheta de acesso agora tem T-001 (2 cartões), T-002, T-003, T-004, T-005, T-006, T-007, T-008 e T-009 (sessão expirada; sem fazenda/peça um convite). O `finish_working_on_nodes` foi chamado para as pranchetas desta página.

## Dúvidas para o dono (linguagem simples)

1. **Convite pelo celular ou pelo e-mail?** Hoje, para convidar um capataz, o app pede o e-mail dele. Como o pessoal do campo vai entrar pelo celular, desenhei o convite pedindo o **número do celular** (o convite só funciona para aquele número). Pode ser assim? Ou o e-mail continua valendo para quem já tem?
2. **"Controller" vira "Gerente"?** No app de hoje existe o cargo "Controller". Nas decisões, o cargo parecido se chama "Gerente". Posso tratar os dois como a mesma coisa?
3. **Apagar o celular depois de muito tempo sem internet.** Hoje, se o aparelho fica muitos dias sem internet, o app avisa que vai apagar os dados dele. Mas foi decidido que o app deixa lançar sem limite de dias. Mantemos o aviso de apagar (com o botão de exportar antes) ou tiramos?
4. **Cotações na tela inicial.** Coloquei boi gordo, garrote, milho e ureia, da praça de Goiás. Quais produtos e qual praça o senhor quer ver por padrão?
5. **Nota rápida depois da entrega.** Coloquei a pergunta "Esta entrega ajudou?" (de 1 a 5) dentro da própria entrega, e a pergunta de 0 a 10 uma vez por trimestre, na tela inicial do celular. Está bom nesses lugares?
6. **Revisões de sincronização no menu.** Hoje elas aparecem pelo aviso "conflito enviado para revisão" e pelas pendências; não criei item no menu lateral. Prefere um item fixo no menu do dono?
7. **Termo de uso e dados para comparação.** No primeiro acesso a pessoa aceita o termo (obrigatório) e pode autorizar, à parte, que os números da fazenda entrem sem o nome nos comparativos da Máxima. Essa segunda autorização deve ser opcional (como desenhado) ou obrigatória?
8. **Agentes de IA no perfil.** Desenhamos uma tela onde a pessoa vê o "assistente" que ela autorizou, o que ele pode fazer e um botão para cortar o acesso. Quem pode conectar um agente: só o dono, ou qualquer pessoa da equipe?

# Política de retenção e de pedidos do titular (LGPD)

Vale para os dados da Central Máxima. As decisões que a sustentam são a D-738 (pedido do titular, registrado com
prazo), a D-739 (retenção), a D-958 (exportação e LGPD) e a D-1007 (a auditoria guarda o dado pessoal pelo prazo legal);
a regra de engenharia é a ENG-180 do [manual](../engenharia/manual.md).

## Quem pede e quem atende

- **Quem pede é o próprio titular**, e só pessoa da fazenda: `usuario.tipo = 'fazenda'` com vínculo ativo
  (`usuario_fazenda` ou `dono_cliente`) naquela fazenda. Pessoa da equipe Máxima não é titular e é recusada.
- **Quem atende é outro admin ativo da fazenda.** O admin nunca atende o próprio pedido.
- **Quando o titular é o único admin ativo**, quem atende é a **diretoria da Máxima**, sempre com o segundo fator
  (`aal2`, D-740). Se houver outro admin ativo, a diretoria é recusada e quem atende é ele. Ao registrar o pedido do
  único admin, o consultor responsável e a diretoria ativa recebem o aviso `pedido_lgpd_do_unico_admin` (sem o nome do titular, com o
  prazo). A regra fica num lugar só, `central.atendente_do_pedido_lgpd`, usada pela Edge e pelas duas etapas do banco.
- Um pedido por tipo por pessoa e por fazenda: enquanto o anterior está aberto, o novo é recusado pelo banco.
- Todo pedido nasce com `prazo_em = pedido_em + 15 dias` (LGPD, art. 19, §1º) e situação `aberto`.

## Cópia (portabilidade)

- O pacote da fazenda em arquivo **ainda não existe**. Até ele entrar, atender um pedido de cópia responde
  "cópia ainda indisponível" e o pedido **continua aberto** — nada é marcado como atendido sem o arquivo na mão.
- Quando o pacote entrar, ele reusa a exportação do E16 (planilha e PDFs) e é entregue ao titular.

## Exclusão: anonimizar, não apagar

A Central **não apaga** o registro operacional. A auditoria é imutável e os cálculos (consumo, alertas, fechamento,
retrospectiva) dependem dos lançamentos; apagar o evento quebraria o histórico da fazenda.

A exclusão roda numa única chamada, `central.anonimizar_titular(pedido_id, atendente_id)` (SECURITY DEFINER,
`search_path` vazio, só `service_role` executa), que numa transação:

| Dado | O que acontece |
| --- | --- |
| `central.usuario` (nome, e-mail, telefone) | Viram o marcador de pessoa anonimizada; a conta fica inativa |
| `central.convite` com o e-mail antigo | E-mail e nome viram o marcador (o convite **não** é apagado) |
| Conta do Auth | E-mail reescrito para `anonimizado+<id>@invalido.local` (a troca também atualiza o `identity_data`), cada chave de `user_metadata` e de `app_metadata` enviada como `null` (o GoTrue apaga a chave) e banimento. O **telefone** é o resíduo: o GoTrue ignora `phone` vazio na API de administração, e a escrita direta no schema `auth` é desaconselhada |
| Pedido em `central.pedido_lgpd` | Fica com situação `atendido`, data, responsável e o resumo do que foi anonimizado |

- A ordem é: anonimizar no banco (`anonimizar_titular`), reescrever a conta do Auth pela API de administração (idempotente)
  e concluir (`concluir_pedido_lgpd`). Se qualquer etapa falhar, o pedido continua `aberto` e o atendimento pode ser
  repetido do começo, sem duplicar a auditoria.
- Atender duas vezes o mesmo pedido é recusado (`pedido_ja_atendido`).
- A exclusão vale **por vínculo** (D-1044). O pedido feito numa fazenda encerra o acesso a ela: o perfil em
  `central.usuario_fazenda` fica inativo, os vínculos dela saem de `central.vinculo_fazenda` e os convites dela com o
  e-mail da pessoa são revogados e anonimizados.
- Se a pessoa ainda tiver vínculo ativo em **outra** fazenda (perfil ativo ou `dono_cliente`), o cadastro, os convites
  das outras fazendas e a conta do Auth **não** são tocados, e o pedido fica `atendido` nessa fazenda, com
  `cadastro_anonimizado = false` e um resumo que diz isso. Só quando não sobra vínculo ativo a anonimização completa da
  tabela acima acontece.
- A decisão entre os dois caminhos e as escritas rodam na mesma transação, com a trava da fazenda
  (`central.admins_da_fazenda`) e uma trava pelo titular (`central.titular_lgpd`): dois pedidos da mesma pessoa em
  fazendas diferentes não podem, juntos, deixá-la sem vínculo e sem anonimização.
- O acesso excluído **não volta** por gatilho nem recálculo. O pedido executado (`central.pedido_lgpd` de exclusão
  com `banco_anonimizado_em`) é o registro da exclusão por pessoa e fazenda. Gatilhos `BEFORE` em
  `central.usuario_fazenda` e `central.vinculo_fazenda` recusam com `LG005` reativar o perfil, regravar a pessoa como
  admin ou dona (`dono_cliente`/`cliente_socio`) e criar ou mover um vínculo para essa fazenda. As outras fazendas e
  as outras pessoas seguem normais.
- A recusa é permanente e vale para o `usuario_id`: não há caminho para desfazer. Quem manteve o cadastro não volta
  àquela fazenda com a mesma conta, nem por convite novo (o aceite também é recusado). Quem teve o cadastro anonimizado
  e volta com uma conta nova (outro `usuario_id`) pode ser convidado de novo.

## O que continua pseudônimo (não é apagado)

- `central.evento.autor_id` e `central.evento_revisao.detalhe`: o lançamento fica, e o autor passa a ser o marcador.
  A revisão pode citar o nome antigo no texto livre, e isso é tratado caso a caso no atendimento.
- `central.aparelho_da_pessoa` e `central.vinculo_fazenda`: ligam ids, não nomes; ficam para a auditoria de acesso.
- `central.auditoria`: **guarda** o antes e o depois, inclusive o nome e o e-mail antigos, para cumprir obrigação legal
  e permitir o exercício de direitos (D-1007). O acesso é restrito à equipe autorizada, e o prazo de guarda será
  definido com o jurídico (D-739). O `auditar_escrita` e o `auditoria_recusar_mudanca` continuam como estão (D-216).

## Resíduo conhecido da conta do Auth

- O **telefone** da conta do Auth não é limpável pela API de administração: o GoTrue só aplica `phone` quando o valor
  é válido e não vazio (`adminUserUpdate`), e escrever direto no schema `auth` é desaconselhado pelo Supabase. O número
  fica como resíduo na conta banida.
- A Central **não cadastra telefone no login**: o acesso é por e-mail (e o celular do campo não é credencial). Se o
  login por SMS entrar, a anonimização terá de limpar o campo — e aí este resíduo sai da política.
- Conferido na fonte do GoTrue: `user_metadata`/`app_metadata` apagam a chave quando ela vai como `null`, e a troca de
  e-mail atualiza o `identity_data` da identidade de e-mail (`identity.UpdateIdentityData`).

## O que ainda não está pronto

- **Arquivos**: a remoção de fotos, áudios e documentos do titular (buckets `campo-audios`, fotos de lançamento e
  documentos) **não** está implementada. O pedido de exclusão anonimiza o cadastro e os convites, mas os arquivos
  continuam nos buckets até o ticket de remoção de arquivos por titular entrar. Esta política não promete o que o
  código não faz.
- **Tela de pedidos**: ainda não existe. Até lá o pedido entra pela função e é acompanhado pela
  tabela `central.pedido_lgpd`.

## Retenção por tipo de dado

| Dado | Prazo | Depois do prazo |
| --- | --- | --- |
| Eventos do livro (`central.evento`) e derivados | Enquanto a fazenda estiver ativa | Ficam; são anonimizados por pedido do titular |
| Áudios do campo (`campo-audios`) | 90 dias (D-954) | Job apaga o arquivo; o lançamento fica |
| Fotos de lançamento e documentos | Enquanto a fazenda estiver ativa | Anonimização por pedido; remoção de arquivo pendente (acima) |
| Pedidos do titular (`central.pedido_lgpd`) | 5 anos, para provar o atendimento | Ficam; o resumo não tem dado pessoal |
| Registros de auditoria (`central.auditoria`) | Prazo legal, a definir com o jurídico (D-739, D-1007) | Acesso restrito à equipe autorizada |
| Convites e sessões | Até o uso ou a expiração | O convite fica anonimizado; a sessão expira |
| Logs de função e de erro | 30 dias | Descartados pelo fornecedor do log |

## Consentimento e termo

- O aceite do termo de uso e do uso de dados anonimizados fica registrado em `central.aceite_do_termo`, com data e
  versão (D-215).
- A revogação do consentimento de dados anonimizados não desfaz o que já foi publicado em comparativos agregados sem
  identificação; o pedido de exclusão dos dados pessoais vale a partir do atendimento.

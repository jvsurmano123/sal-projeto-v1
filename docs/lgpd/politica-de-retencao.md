# Política de retenção e de pedidos do titular (LGPD)

Vale para os dados da Central Máxima. As decisões que a sustentam são a D-738 (pedido do titular, registrado com
prazo), a D-739 (retenção) e a D-958 (exportação e LGPD); a regra de engenharia é a ENG-180 do
[manual](../engenharia/manual.md).

## Quem pode pedir

- **Cópia dos dados**: o próprio titular, a qualquer momento, pela tela de pedidos ou pelo contato com a Máxima.
- **Exclusão dos dados pessoais**: o próprio titular ou o admin da fazenda em que ele está. O pedido de outra pessoa
  fica registrado com quem pediu (`pedido_por_id`) e com o titular de quem se trata (`titular_id`).
- Quem registra um pedido **não** o atende: o atendimento é da Máxima, e fica registrado com data e responsável.

## Prazo

- Todo pedido nasce com `prazo_em = pedido_em + 15 dias` (LGPD, art. 19, §1º) e situação `aberto`.
- Um pedido por tipo por pessoa e por fazenda: enquanto o anterior está aberto, o novo é recusado pelo banco.
- O acompanhamento é pela tabela `central.pedido_lgpd` (situação, prazo, atendimento e resumo do que foi feito).

## Cópia (portabilidade)

- O pacote da fazenda é gerado pelo admin: cadastro, rebanho, pastagens, estoque, eventos do período, pessoas e
  documentos, em arquivo (planilha e PDF quando houver), com o mesmo conteúdo que as telas mostram.
- O arquivo é entregue ao titular; nada é enviado para fora do ambiente da Central sem pedido dele.

## Exclusão: anonimizar, não apagar

A Central **não apaga** o registro operacional. A auditoria é imutável e os cálculos (consumo, alertas, fechamento,
retrospectiva) dependem dos lançamentos; apagar o evento quebraria o histórico da fazenda e a própria prova de que o
pedido foi atendido.

O que acontece, em tempo de execução, pela função `atender-pedido-lgpd` (nunca por migration):

| Dado | O que acontece |
| --- | --- |
| Nome, e-mail e telefone em `central.usuario` | Viram o marcador de pessoa anonimizada; nenhum dado pessoal fica legível |
| Conta do Auth | Desativada pela API de administração; não entra mais |
| Eventos, lançamentos, distribuições, visitas | Ficam, com o autor **pseudonimizado** pelo marcador |
| Documentos e arquivos com dado pessoal | Removidos do bucket quando o pedido é de exclusão |
| Pedido em `central.pedido_lgpd` | Fica, com situação `atendido`, data, responsável e o resumo do que foi anonimizado |

- A função recusa atender duas vezes o mesmo pedido e recusa atender pedido de outra fazenda sem autorização.
- A operação inteira é gravada em `central.auditoria`: quem pediu, quem atendeu, quando e o que foi anonimizado. O
  resumo não repete dado pessoal.
- A anonimização é irreversível: o marcador não guarda o valor anterior nem a chave para voltar.

## Retenção por tipo de dado

| Dado | Prazo | Depois do prazo |
| --- | --- | --- |
| Eventos do livro (`central.evento`) e derivados | Enquanto a fazenda estiver ativa, para o histórico e os cálculos | Ficam; são anonimizados por pedido do titular, não por tempo |
| Áudios do campo (`campo-audios`) | 90 dias (D-954) | Job apaga o arquivo; o lançamento fica |
| Fotos de lançamento | Enquanto a fazenda estiver ativa | Anonimizadas por pedido do titular |
| Pedidos do titular (`central.pedido_lgpd`) | 5 anos, para provar o atendimento | Ficam; o resumo não tem dado pessoal |
| Convites e sessões | Até o uso ou a expiração | Apagados pelo próprio fluxo |
| Logs de função e de erro | 30 dias | Descartados pelo fornecedor do log |

## Consentimento e termo

- O aceite do termo de uso e do uso de dados anonimizados fica registrado em `central.aceite_do_termo`, com data e
  versão (D-215).
- A revogação do consentimento de dados anonimizados não desfaz o que já foi publicado em comparativos agregados sem
  identificação; o pedido de exclusão dos dados pessoais vale a partir do atendimento.

## O que ainda não está pronto

- A **tela de pedidos** (menu e acompanhamento) depende de prancheta aprovada no Paper e ainda não existe; hoje o
  pedido entra pela função e é acompanhado pela tabela.
- O **pacote da fazenda em arquivo** reusa a exportação do E16 (planilha e PDFs); a versão única com todos os dados da
  fazenda entra junto com a tela.

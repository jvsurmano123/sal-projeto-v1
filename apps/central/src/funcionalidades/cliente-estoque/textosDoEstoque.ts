import type { SituacaoDoLancamentoDoEscritorio } from '@central/aplicacao';

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem conexão com a Central. Tente de novo quando o sinal voltar.',
  falha_no_servidor: 'A Central não respondeu. Tente de novo.',
  indisponivel: 'O catálogo de insumos não está disponível agora.',
  sem_vinculo_com_a_fazenda: 'Sua conta não tem vínculo com esta fazenda.',
  acao_fora_do_perfil: 'Seu perfil não pode fazer esse lançamento nesta fazenda.',
  sem_permissao: 'Seu perfil não pode fazer esse lançamento nesta fazenda.',
  saldo_insuficiente: 'O saldo do estoque não cobre essa quantidade.',
  quantidade_invalida: 'Informe uma quantidade maior que zero.',
  motivo_obrigatorio: 'Escreva o motivo do ajuste.',
  insumo_nao_encontrado: 'Esse insumo não está mais ativo na fazenda. Recarregue a tela.',
  embalagem_nao_encontrada: 'Essa embalagem não é desse insumo.',
  catalogo_sem_o_insumo: 'Esse insumo não está no catálogo vigente de insumos.',
  entrada_sem_preco_pendente: 'O preço dessa entrada já foi informado.',
};

export function mensagemDaFalhaDoEstoque(codigo: string): string {
  return MENSAGENS[codigo] ?? `O lançamento não foi gravado (${codigo}).`;
}

export const AGUARDANDO_APROVACAO =
  'Enviado para aprovação: aguardando aprovação do gerente ou do dono. O saldo só muda depois da aprovação.';

export const NOTA_DA_APROVACAO =
  'Com diferença, o ajuste fica aguardando aprovação do gerente ou do dono e o saldo só muda depois.';

export const INSUMO_CADASTRADO =
  'Insumo cadastrado. Ele aparece nos saldos com o saldo inicial desconhecido até a primeira contagem.';

export function avisoDoLancamento(
  tipo: string,
  situacao: SituacaoDoLancamentoDoEscritorio,
  falhaDoPreco: string | null,
): string {
  if (situacao === 'aguardando_aprovacao') return AGUARDANDO_APROVACAO;
  if (situacao === 'em_revisao') {
    return 'Enviado para revisão: o estoque mudou desde a última leitura e o lançamento precisa ser conferido.';
  }
  const registrado = tipo === 'estoque_entrada' ? 'Entrada registrada.' : 'Saldo ajustado.';
  return falhaDoPreco === null
    ? registrado
    : `${registrado} O preço não foi gravado: ${mensagemDaFalhaDoEstoque(falhaDoPreco)}`;
}

const MENSAGENS: Readonly<Record<string, string>> = {
  motivo_obrigatorio: 'Escreva o motivo. Ele é obrigatório.',
  saldo_insuficiente: 'O saldo do estoque não cobre essa quantidade.',
  quantidade_invalida: 'Informe uma quantidade maior que zero.',
  sem_itens: 'Informe pelo menos um insumo.',
  insumo_nao_encontrado: 'Esse insumo não está no aparelho. Sincronize e tente de novo.',
  embalagem_nao_encontrada: 'Essa embalagem não é desse insumo.',
  acao_fora_do_perfil: 'Seu perfil não pode fazer esse lançamento.',
  sem_pacote_no_aparelho: 'O aparelho ainda não tem os dados da fazenda.',
};

export function mensagemDoErro(codigo: string): string {
  return MENSAGENS[codigo] ?? 'Não foi possível salvar. Confira os dados e tente de novo.';
}

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_peso_do_saco: 'O suplemento está sem o peso do saco. Peça ao consultor para cadastrar.',
  produto_pronto_insuficiente: 'Não há sacos prontos suficientes no estoque. Registre a batida antes.',
  saldo_insuficiente: 'O saldo do estoque não cobre essa quantidade.',
  sacos_invalidos: 'Informe um número inteiro de sacos, maior que zero.',
  formula_nao_vigente: 'A fórmula mudou. Volte e abra a batida de novo.',
  retroativo_sem_dia_passado: 'O dia da correção precisa ser anterior a hoje.',
  dia_fora_de_hoje: 'Só dá para lançar no dia de hoje. Para outro dia, use o modo correção.',
  retiro_fora_do_escopo: 'Esse retiro não é seu.',
  acao_fora_do_perfil: 'Seu perfil não pode fazer esse lançamento.',
  sem_pacote_no_aparelho: 'O aparelho ainda não tem os dados da fazenda.',
  evento_de_outra_pessoa: 'Só o gerente ou o admin corrige o lançamento de outra pessoa.',
  lancamento_anterior_nao_encontrado: 'O lançamento anterior não está mais no aparelho. Volte e abra o cocho de novo.',
  lancamento_anterior_diferente: 'O lançamento anterior não é deste cocho, deste dia ou deste suplemento.',
  cocho_ja_lancado_no_aparelho:
    'Não foi salvo: este cocho já tinha um lançamento guardado neste aparelho. Veja em Pendências.',
};

export function mensagemDoErro(codigo: string): string {
  return MENSAGENS[codigo] ?? 'Não foi possível salvar. Confira os dados e tente de novo.';
}

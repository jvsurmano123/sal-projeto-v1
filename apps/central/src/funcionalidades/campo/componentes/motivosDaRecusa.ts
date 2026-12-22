export const SEM_ESPACO_NO_APARELHO = 'Não deu para guardar no aparelho. Libere espaço e tente de novo.';

export const CODIGO_DE_OUTRA_CONTA = 'autor_fora_do_aparelho';

export const MOTIVOS_DA_RECUSA: Readonly<Record<string, string>> = {
  produto_pronto_insuficiente:
    'Não havia sacos prontos suficientes no estoque. Tente de novo depois da batida ou descarte.',
  saldo_insuficiente: 'O saldo não era suficiente. Tente de novo depois da entrada ou descarte.',
  retiro_fora_do_escopo: 'Esse retiro não é seu. Descarte e peça ao gerente.',
  acao_fora_do_perfil: 'Seu perfil não pode fazer esse lançamento. Descarte e peça ao gerente.',
  lancamento_invalido: 'O lançamento veio incompleto. Descarte e lance de novo.',
  fora_da_janela_do_campo: 'Este dia já saiu da janela de 62 dias do aparelho. Descarte e lance no dia de hoje.',
  reenvio_invalido: 'Esta recusa já foi reenviada ou não é mais sua. Descarte este item.',
  [CODIGO_DE_OUTRA_CONTA]: 'Este lançamento foi feito em outro aparelho. Peça para a pessoa entrar neste aparelho.',
  autor_de_outra_fazenda: 'Este lançamento é de outra fazenda. Descarte e lance na fazenda certa.',
  vinculo_desativado:
    'O vínculo com esta fazenda foi desativado depois deste lançamento. Nada foi perdido: ele foi para a revisão.',
  lancamento_apos_desativacao:
    'Este lançamento é depois da desativação do vínculo. Descarte e lance com o vínculo ativo.',
  texto_obrigatorio: 'O texto ficou vazio. Toque em Corrigir e escreva.',
  acao_nao_encontrada: 'Esta ação não está mais na lista. Avise o gerente ou descarte este item.',
  acao_ja_feita: 'Esta ação já foi marcada como feita. Você pode descartar este item.',
  cocho_ja_lancado_no_aparelho:
    'Este cocho já tem um lançamento guardado neste aparelho que ainda não entrou nos números. Veja em Pendências.',
  mes_fechado: 'Este mês já está fechado. Fale com o gerente ou descarte.',
  dia_no_futuro: 'O dia deste lançamento está no futuro. Confira a data do celular.',
  dia_fora_de_hoje: 'Este lançamento só vale para o dia em que foi feito. Descarte e lance no dia de hoje.',
  lote_nao_encontrado: 'Este lote não está mais ativo. Descarte e lance no lote certo.',
  pasto_nao_encontrado: 'Este pasto não existe mais. Descarte e lance no pasto certo.',
  cabecas_acima_do_lote: 'Passa da quantidade que há no lote. Corrija a quantidade.',
  cabecas_acima_do_que_falta: 'Mais cabeças do que faltavam neste lote. Corrija a quantidade.',
  cabecas_invalidas: 'A quantidade de cabeças não vale. Corrija a quantidade.',
  quantidade_invalida: 'A quantidade informada não vale. Corrija a quantidade.',
  sacos_invalidos: 'A quantidade de sacos não vale. Corrija a quantidade.',
  area_maior_que_o_pasto: 'A área passa do que faltava fazer neste pasto. Corrija a área.',
  vedacao_sobreposta: 'Já existe uma vedação neste pasto nesse período. Corrija o início ou o fim.',
  fim_antes_do_inicio: 'O fim precisa ser depois do início. Corrija as datas.',
  sem_vinculo_com_a_fazenda: 'Você não tem vínculo com esta fazenda. Avise o gerente.',
};

const INCOMPLETO_QUE_DA_PARA_CORRIGIR = 'O lançamento veio incompleto. Corrija ou descarte.';

export function motivoDaRecusa(codigo: string): string {
  return MOTIVOS_DA_RECUSA[codigo] ?? 'O servidor não aceitou este lançamento. Avise o gerente.';
}

export function motivoDoQueDaParaCorrigir(codigo: string): string {
  return codigo === 'lancamento_invalido' ? INCOMPLETO_QUE_DA_PARA_CORRIGIR : motivoDaRecusa(codigo);
}

export function motivoDeNaoSalvar(codigo: string): string {
  return MOTIVOS_DA_RECUSA[codigo] ?? 'Não deu para salvar. Confira os dados e tente de novo.';
}

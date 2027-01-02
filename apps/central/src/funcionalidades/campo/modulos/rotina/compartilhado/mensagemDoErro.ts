import type { ErroDeLancarNoCampo } from '@central/aplicacao';

const MENSAGENS: Readonly<Partial<Record<string, string>>> = {
  vedacao_sobreposta: 'Já existe uma vedação neste pasto nesse período. Mude o início ou o fim.',
  sem_vedacao_planejada: 'Este pasto não tem vedação planejada para hoje. Fale com o consultor.',
  fora_da_vedacao_planejada: 'A vedação não bate com o planejado pelo consultor. Atualize os dados do aparelho.',
  dia_fora_de_hoje: 'Este lançamento só vale para o dia de hoje.',
  fim_antes_do_inicio: 'O fim precisa ser depois do início.',
  milimetros_invalidos: 'Chuva acima do máximo do dia. Confira o valor lido.',
  sem_itens: 'Informe a chuva de pelo menos um pluviômetro.',
  infestacao_invalida: 'A infestação vai de 0 a 5.',
  altura_invalida: 'A altura não pode ser negativa.',
  quantidade_invalida: 'Confira a quantidade informada.',
  cabecas_invalidas: 'Informe quantas cabeças foram feitas.',
  cabecas_acima_do_que_falta: 'Mais cabeças do que faltam neste lote.',
  area_maior_que_o_pasto: 'A área passa do que falta fazer neste pasto.',
  saldo_insuficiente: 'Não há saldo suficiente no estoque para esta baixa.',
  acao_ja_feita: 'Esta ação já foi marcada como feita.',
  acao_ja_validada: 'Esta ação já foi validada e não dá mais para reabrir.',
  acao_nao_feita: 'Esta ação não está mais marcada como feita. Sincronize e confira.',
  acao_nao_encontrada: 'Esta ação não está mais neste celular. Sincronize e confira.',
  motivo_obrigatorio: 'Escreva o motivo.',
  texto_obrigatorio: 'Escreva o comentário antes de enviar.',
  dia_no_futuro: 'O dia não pode ser no futuro.',
  mes_fechado: 'Este mês já está fechado.',
  acao_fora_do_perfil: 'Seu perfil não pode lançar isto.',
  retiro_fora_do_escopo: 'Este retiro não é do seu acesso.',
  sem_pacote_no_aparelho: 'O aparelho ainda não tem os dados da fazenda.',
};

export function mensagemDoErro(erro: ErroDeLancarNoCampo): string {
  return MENSAGENS[erro.codigo] ?? 'Não foi possível salvar. Confira os dados e tente de novo.';
}

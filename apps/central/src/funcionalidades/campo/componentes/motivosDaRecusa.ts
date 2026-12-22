import type { ErroDeCorrigir, ErroDeRegistrarLancamento } from '@central/aplicacao';
import type { ErroDaVersaoDoPayload } from '@central/contratos';
import type { CodigoDoErroDoCampo } from '@central/dominio';

export const SEM_ESPACO_NO_APARELHO = 'Não deu para guardar no aparelho. Libere espaço e tente de novo.';

export const CODIGO_DE_OUTRA_CONTA = 'autor_fora_do_aparelho';

export type CodigoDaRecusa =
  | ErroDeRegistrarLancamento['codigo']
  | ErroDeCorrigir['codigo']
  | ErroDaVersaoDoPayload['codigo']
  | 'lancamento_invalido'
  | 'lancamento_de_outra_fazenda'
  | 'vinculo_desativado';

export const MOTIVOS_DA_RECUSA: Readonly<Record<CodigoDaRecusa, string>> = {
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
  acao_ja_validada: 'Esta ação já foi validada e não dá mais para reabrir. Descarte este item.',
  acao_nao_feita:
    'Esta ação não está mais marcada como feita. Descarte este item e decida de novo quando o responsável marcar.',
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
  acao_desligada_para_o_usuario:
    'Esse lançamento está desligado para você. Fale com o gerente. Se ele liberar, toque em Tentar de novo.',
  nao_e_o_responsavel: 'Esta ação está no nome de outra pessoa. Avise o responsável ou o gerente e descarte este item.',
  lote_a_caminho:
    'Este lote está a caminho de outro retiro. Espere aceitarem a chegada e toque em Tentar de novo, ou descarte.',
  ajuste_local_sem_justificativa: 'Faltou escrever o motivo da mudança. Descarte e lance de novo com o motivo.',
  evento_de_outra_pessoa: 'Outra pessoa fez esse lançamento. Peça ao gerente para corrigir e descarte este item.',
  payload_versao_desconhecida:
    'O servidor ainda não conhece esta versão do aplicativo. Não descarte. Tente de novo mais tarde e avise o gerente.',
  lancamento_de_outra_fazenda: 'Este lançamento é de outra fazenda. Descarte e lance na fazenda certa.',
  fazenda_nao_encontrada: 'O servidor não achou esta fazenda. Não descarte. Avise o gerente.',
  chave_reutilizada:
    'Este lançamento já chegou ao servidor com outros números. Confira com o gerente antes de lançar de novo.',
  sem_conexao: 'O sinal caiu no envio. O lançamento continua guardado neste aparelho.',
  falha_no_servidor: 'O servidor não respondeu direito. O lançamento continua guardado neste aparelho.',
  sem_pacote_no_aparelho: 'O aparelho ainda não tem os dados da fazenda. Baixe os dados com internet.',
  nao_encontrado: 'Este lançamento não está mais neste aparelho. Volte para Pendências.',
  so_o_que_foi_recusado: 'Só dá para corrigir o que foi recusado. Volte para Pendências.',
  de_outra_pessoa: 'Outra pessoa fez esse lançamento neste aparelho. Só ela pode corrigir.',
  tipo_diferente: 'A correção não é do mesmo tipo do lançamento. Descarte e lance de novo.',
  altura_invalida: 'A altura do capim não vale. Corrija a altura.',
  categoria_nao_encontrada: 'Esta categoria não está mais na lista. Descarte e lance com a categoria certa.',
  causa_nao_encontrada: 'Esta causa da morte não está mais na lista. Descarte e lance com a causa certa.',
  cocho_nao_encontrado: 'Este cocho não está mais na lista. Descarte e lance no cocho certo.',
  descricao_obrigatoria: 'Faltou contar o que aconteceu. Descarte e lance de novo com a descrição.',
  destino_invalido: 'O destino do gado não vale. Descarte e escolha o destino de novo.',
  dia_invalido: 'O dia deste lançamento não vale. Descarte e lance no dia certo.',
  embalagem_nao_encontrada: 'Esta embalagem não é desse insumo. Descarte e lance com a embalagem certa.',
  formula_nao_vigente: 'A fórmula mudou. Descarte e lance a batida de novo.',
  infestacao_invalida: 'A infestação vai de 0 a 5. Corrija o número.',
  insumo_nao_encontrado: 'Este insumo não está mais na lista. Descarte e lance com o insumo certo.',
  item_nao_encontrado: 'Este manejo sanitário não está mais no calendário. Avise o gerente ou descarte.',
  linha_nao_encontrada: 'Este grupo de animais não está mais no lote. Descarte e lance de novo.',
  lancamento_anterior_diferente:
    'O lançamento a corrigir não é deste cocho, deste dia ou deste suplemento. Descarte e lance de novo.',
  lancamento_anterior_nao_encontrado:
    'O lançamento que este corrigia não vale mais. Se este está certo, toque em Tentar de novo. Se não, corrija ou descarte.',
  milimetros_invalidos: 'A chuva informada não vale. Corrija os milímetros.',
  motivo_obrigatorio: 'Faltou o motivo. Escreva o motivo.',
  nome_obrigatorio: 'Faltou o nome do lote novo. Descarte e lance de novo com o nome.',
  operacao_nao_encontrada: 'Este trato não está mais no planejamento. Avise o gerente ou descarte.',
  peso_invalido: 'O peso informado não vale. Corrija o peso.',
  pluviometro_nao_encontrado: 'Este pluviômetro não está mais na lista. Descarte e lance no pluviômetro certo.',
  raca_nao_encontrada: 'Esta raça não está mais na lista. Descarte e lance com a raça certa.',
  retiro_nao_encontrado: 'Este retiro não está mais na lista. Descarte e lance no retiro certo.',
  retroativo_sem_dia_passado: 'Lançamento de dia passado precisa de um dia antes de hoje. Descarte e lance de novo.',
  sem_itens: 'O lançamento foi sem nenhum item. Descarte e lance de novo.',
  sem_peso_do_saco: 'O suplemento está sem o peso do saco. Peça ao consultor para cadastrar.',
  sem_vedacao_planejada: 'Este pasto não tem vedação planejada para o dia. Fale com o consultor.',
  fora_da_vedacao_planejada: 'A vedação não bate com a planejada. Fale com o consultor.',
  sexo_nao_confere: 'O sexo dos animais não bate com a categoria. Descarte e lance com a categoria certa.',
  soma_nao_fecha: 'A soma das cabeças não bate com o total do lote. Corrija as quantidades.',
  suplemento_nao_encontrado: 'Este suplemento não está mais na lista. Descarte e lance com o suplemento certo.',
};

const MOTIVO_PELO_CODIGO: ReadonlyMap<string, string> = new Map(Object.entries(MOTIVOS_DA_RECUSA));

export const CAUSAS_DA_REVISAO: Readonly<
  Record<CodigoDoErroDoCampo | 'autor_desativado' | 'vinculo_desativado', string>
> = {
  acao_nao_encontrada: 'Esta ação não está mais na lista.',
  acao_ja_feita: 'Esta ação já foi marcada como feita.',
  acao_ja_validada: 'Esta ação já estava validada quando o pedido de reabrir chegou.',
  acao_nao_feita: 'Esta ação não estava mais marcada como feita quando a sua decisão chegou.',
  altura_invalida: 'A altura do capim não vale.',
  area_maior_que_o_pasto: 'A área passa do que faltava fazer neste pasto.',
  autor_desativado: 'A conta de quem lançou foi desativada.',
  cabecas_acima_do_lote: 'Passa da quantidade que há no lote.',
  cabecas_acima_do_que_falta: 'Tem mais cabeças do que faltavam neste lote.',
  cabecas_invalidas: 'A quantidade de cabeças não vale.',
  categoria_nao_encontrada: 'Esta categoria não está mais na lista.',
  causa_nao_encontrada: 'Esta causa da morte não está mais na lista.',
  cocho_nao_encontrado: 'Este cocho não está mais na lista.',
  descricao_obrigatoria: 'Faltou contar o que aconteceu.',
  destino_invalido: 'O destino do gado não vale.',
  dia_fora_de_hoje: 'Este lançamento só valia para o dia em que foi feito.',
  dia_invalido: 'O dia deste lançamento não vale.',
  dia_no_futuro: 'O dia deste lançamento está no futuro.',
  embalagem_nao_encontrada: 'Esta embalagem não é desse insumo.',
  fim_antes_do_inicio: 'O fim está antes do início.',
  fora_da_vedacao_planejada: 'A vedação não bate com a planejada.',
  formula_nao_vigente: 'A fórmula mudou.',
  infestacao_invalida: 'A infestação passa do limite de 0 a 5.',
  insumo_nao_encontrado: 'Este insumo não está mais na lista.',
  item_nao_encontrado: 'Este manejo sanitário não está mais no calendário.',
  lancamento_anterior_diferente: 'O lançamento a corrigir é de outro cocho, dia ou suplemento.',
  lancamento_anterior_nao_encontrado: 'O servidor não achou o lançamento que este corrige.',
  linha_nao_encontrada: 'Este grupo de animais não está mais no lote.',
  lote_a_caminho: 'Este lote está a caminho de outro retiro.',
  lote_nao_encontrado: 'Este lote não está mais ativo.',
  milimetros_invalidos: 'A chuva informada não vale.',
  motivo_obrigatorio: 'Faltou o motivo.',
  nome_obrigatorio: 'Faltou o nome do lote novo.',
  operacao_nao_encontrada: 'Este trato não está mais no planejamento.',
  pasto_nao_encontrado: 'Este pasto não existe mais.',
  peso_invalido: 'O peso informado não vale.',
  pluviometro_nao_encontrado: 'Este pluviômetro não está mais na lista.',
  produto_pronto_insuficiente: 'Não havia sacos prontos suficientes no estoque.',
  quantidade_invalida: 'A quantidade informada não vale.',
  raca_nao_encontrada: 'Esta raça não está mais na lista.',
  retiro_nao_encontrado: 'Este retiro não está mais na lista.',
  retroativo_sem_dia_passado: 'Era lançamento de dia passado, mas veio com o dia de hoje.',
  sacos_invalidos: 'A quantidade de sacos não vale.',
  saldo_insuficiente: 'O saldo não era suficiente.',
  sem_itens: 'O lançamento foi sem nenhum item.',
  sem_peso_do_saco: 'O suplemento está sem o peso do saco.',
  sem_vedacao_planejada: 'Este pasto não tem vedação planejada para o dia.',
  sexo_nao_confere: 'O sexo dos animais não bate com a categoria.',
  soma_nao_fecha: 'A soma das cabeças não bate com o total do lote.',
  suplemento_nao_encontrado: 'Este suplemento não está mais na lista.',
  texto_obrigatorio: 'O texto ficou vazio.',
  vedacao_sobreposta: 'Já existe uma vedação neste pasto nesse período.',
  vinculo_desativado: 'O vínculo com esta fazenda foi desativado depois deste lançamento.',
};

const CAUSA_PELO_CODIGO: ReadonlyMap<string, string> = new Map(Object.entries(CAUSAS_DA_REVISAO));

const EM_REVISAO = 'Foi para a revisão. O gerente vai decidir. Não precisa lançar de novo.';

export function textoDaRevisao(codigo: string | undefined): string {
  const causa = CAUSA_PELO_CODIGO.get(codigo ?? '');
  return causa === undefined ? EM_REVISAO : `${causa} ${EM_REVISAO}`;
}

const NOMES_DOS_CAMPOS: ReadonlyMap<string, string> = new Map([
  ['texto', 'Texto'],
  ['observacao', 'Observação'],
  ['motivo', 'Motivo'],
  ['motivoOutro', 'Qual motivo?'],
  ['gta', 'GTA'],
  ['titulo', 'O que fazer'],
  ['detalhe', 'Detalhe'],
  ['descricao', 'Descrição'],
  ['novoNome', 'Nome do lote'],
  ['capim', 'Capim'],
  ['invasoras', 'Invasoras'],
  ['tipoInvasoras', 'Tipo de invasoras'],
  ['agricultura', 'Agricultura'],
  ['cabecas', 'Cabeças'],
  ['sacos', 'Sacos'],
  ['quilos', 'Quilos'],
  ['embalagens', 'Embalagens'],
  ['quilosContados', 'Quilos contados'],
  ['pesoMedioKg', 'Peso médio'],
  ['animaisPesados', 'Animais pesados'],
  ['pesoVivoKg', 'Peso vivo'],
  ['pesoCarcacaKg', 'Peso da carcaça'],
  ['milimetros', 'Chuva lida'],
  ['areaFeitaHa', 'Área feita'],
  ['quantidadeKg', 'Quantidade usada'],
  ['alturaCm', 'Altura do capim'],
  ['infestacao', 'Infestação'],
  ['areaInvasorasPct', 'Área com invasoras'],
  ['soloExpostoPct', 'Solo exposto'],
  ['inicio', 'Começa'],
  ['fim', 'Termina'],
  ['objetivo', 'Objetivo'],
  ['km', 'Quilometragem'],
  ['kmInicial', 'Quilometragem'],
  ['medidas', 'Quanto mediu?'],
  ['valor', 'Quanto mediu?'],
]);

type ErroDaRecusa = { readonly codigo: string; readonly campo?: string | null };

const INCOMPLETO_QUE_DA_PARA_CORRIGIR = 'O lançamento veio incompleto. Corrija ou descarte.';

function campoRecusado({ codigo, campo }: ErroDaRecusa): string | undefined {
  if (codigo !== 'lancamento_invalido') return undefined;
  const nome = NOMES_DOS_CAMPOS.get(campo?.split('.').at(-1) ?? '');
  return nome === undefined ? undefined : `O servidor não aceitou o campo “${nome}”.`;
}

export function motivoDaRecusa(erro: ErroDaRecusa): string {
  const recusado = campoRecusado(erro);
  if (recusado !== undefined) return `${recusado} Descarte e lance de novo.`;
  return MOTIVO_PELO_CODIGO.get(erro.codigo) ?? 'O servidor não aceitou este lançamento. Avise o gerente.';
}

export function motivoDoQueDaParaCorrigir(erro: ErroDaRecusa): string {
  const recusado = campoRecusado(erro);
  if (recusado !== undefined) return `${recusado} Corrija esse campo, ou descarte e lance de novo.`;
  return erro.codigo === 'lancamento_invalido' ? INCOMPLETO_QUE_DA_PARA_CORRIGIR : motivoDaRecusa(erro);
}

export function motivoDeNaoSalvar(codigo: string): string {
  return MOTIVO_PELO_CODIGO.get(codigo) ?? 'Não deu para salvar. Confira os dados e tente de novo.';
}

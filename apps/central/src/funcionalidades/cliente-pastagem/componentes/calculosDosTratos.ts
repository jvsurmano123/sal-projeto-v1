import type {
  DadosDosTratosDaTelaDePastagem,
  OperacaoDoRascunhoDosTratos,
  OperacaoDeTratoDaTelaDePastagem,
} from '@central/aplicacao';

const MENSAGENS_DA_RECUSA: Readonly<Record<string, string>> = {
  rascunho_desatualizado:
    'Outra pessoa mudou este rascunho depois que você abriu. Recarregue a tela e refaça a mudança.',
  versao_desatualizada: 'Saiu uma versão nova depois que você abriu. Recarregue a tela antes de publicar.',
  sem_rascunho: 'Não há rascunho para publicar. Salve uma mudança antes.',
  sem_permissao: 'Você não tem permissão para mudar os tratos desta fazenda.',
  sem_conexao: 'Sem conexão. Nada foi gravado; tente de novo quando a internet voltar.',
  nome_vazio: 'Dê um nome à operação.',
  dose_invalida: 'Informe a dose em kg por hectare (maior que zero).',
  insumo_fora_da_fazenda: 'O insumo escolhido não está ativo no estoque da fazenda.',
  operacao_sem_pasto: 'Escolha pelo menos um pasto em cada operação.',
  pasto_repetido: 'Cada pasto entra uma vez só na operação.',
  pasto_fora_da_fazenda: 'Um dos pastos escolhidos não é desta fazenda.',
  area_invalida: 'Informe a área de cada pasto (maior que zero).',
  pasto_sem_area_oficial: 'Um dos pastos está sem área oficial. Cadastre a área antes de planejar.',
  area_acima_da_oficial: 'A área informada passa da área oficial do pasto.',
};

const MESES_ABREVIADOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MES_DE_INICIO_DA_SAFRA = 10;
const MESES_NA_SAFRA = 12;

export type OperacaoInformada = {
  readonly nome: string;
  readonly insumoId: string;
  readonly doseKgHa: number;
  readonly mes: number;
  readonly pastos: readonly { readonly pastoId: string; readonly areaHa: number }[];
};

export function mensagemDaRecusa(codigo: string) {
  return MENSAGENS_DA_RECUSA[codigo] ?? 'Não deu para gravar agora. Nada foi perdido na tela; tente de novo.';
}

export function decimal(texto: string) {
  return Number(texto.replace(',', '.'));
}

export function operacoesDoRascunho(
  operacoes: readonly OperacaoDeTratoDaTelaDePastagem[],
  idsIniciais: ReadonlySet<string>,
): readonly OperacaoDoRascunhoDosTratos[] {
  return operacoes.map((operacao) => ({
    id: idsIniciais.has(operacao.id) ? operacao.id : null,
    nome: operacao.nome,
    insumoId: operacao.insumoId,
    doseKgHa: operacao.doseKgHa,
    mes: operacao.mesNumero,
    pastos: operacao.pastosDoPlano.map((pasto) => ({ pastoId: pasto.pastoId, areaHa: pasto.areaHa })),
  }));
}

function posicaoNaSafra(mes: number) {
  return ((mes - MES_DE_INICIO_DA_SAFRA + MESES_NA_SAFRA) % MESES_NA_SAFRA) + 1;
}

function chaveDaOperacao(operacao: OperacaoDeTratoDaTelaDePastagem) {
  return JSON.stringify([
    operacao.nome,
    operacao.insumoId,
    operacao.doseKgHa,
    operacao.mesNumero,
    operacao.pastosDoPlano.map((pasto) => [pasto.pastoId, pasto.areaHa]),
  ]);
}

export function contarAlteracoes(
  iniciais: readonly OperacaoDeTratoDaTelaDePastagem[],
  atuais: readonly OperacaoDeTratoDaTelaDePastagem[],
) {
  const chaves = new Set(iniciais.map(chaveDaOperacao));
  return atuais.filter((operacao) => !chaves.has(chaveDaOperacao(operacao))).length;
}

export function montarOperacaoDaTela(props: {
  readonly id: string;
  readonly informada: OperacaoInformada;
  readonly conteudo: DadosDosTratosDaTelaDePastagem;
  readonly anterior: OperacaoDeTratoDaTelaDePastagem | undefined;
}): OperacaoDeTratoDaTelaDePastagem {
  const { id, informada, conteudo, anterior } = props;
  const insumo = conteudo.insumos.find((conhecido) => conhecido.id === informada.insumoId);
  const pastosDoPlano = informada.pastos.map((pasto) => ({
    pastoId: pasto.pastoId,
    nome: conteudo.pastos.find((conhecido) => conhecido.pastoId === pasto.pastoId)?.nome ?? 'Pasto',
    areaHa: pasto.areaHa,
  }));
  const area = pastosDoPlano.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  const atrasada = posicaoNaSafra(informada.mes) < posicaoNaSafra(conteudo.mesAtual) ? 'sim' : 'nao';
  return {
    id,
    nome: informada.nome,
    produto: `${insumo?.nome ?? 'Insumo'} · ${String(informada.doseKgHa).replace('.', ',')} kg/ha`,
    mes: MESES_ABREVIADOS[informada.mes - 1] ?? '',
    mesNumero: informada.mes,
    insumoId: informada.insumoId,
    doseKgHa: informada.doseKgHa,
    pastos: pastosDoPlano.length,
    areaPlanejadaHa: area,
    quantidadePlanejada: Math.round(area * informada.doseKgHa),
    unidade: 'kg',
    atrasada,
    pastosDoPlano,
    execucoes: anterior?.execucoes ?? [],
  };
}

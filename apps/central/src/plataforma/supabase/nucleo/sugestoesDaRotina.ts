import type {
  DadosDasSugestoesDaTelaDeRotina,
  LancamentoParaMarcarDaTelaDeRotina,
  SugestaoDaTelaDeRotina,
} from '@central/aplicacao';

export type SugestaoLida = {
  readonly id: string;
  readonly regra: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly destaque: string;
  readonly sugestao: string;
  readonly situacao?: string;
  readonly motivo?: string | null;
};

export type DistribuicaoLida = {
  readonly id: string;
  readonly dia_fato: string;
  readonly payload: unknown;
};

export const SUGERIR_CORRECAO = 'Sugerir correção';
export const SUGERIR_ANULAR = 'Sugerir anular o repetido';
export const DESCARTAR = 'Descartar';

const ROTULO_DA_REGRA: Readonly<Record<string, string>> = {
  distribuicao_repetida: 'Regra · distribuição repetida',
  fora_da_faixa: 'Regra · fora da faixa',
  salto_no_historico: 'Regra · salto no histórico',
  marcada_pelo_consultor: 'Marcada pelo consultor',
};

const ROTULO_DA_SUGESTAO: Readonly<Record<string, string>> = {
  aberta: 'Marca da regra',
  sugerida: 'Enviado à fazenda',
  recusada: 'Recusado pela fazenda',
};

function situacaoDa(sugestao: SugestaoLida): 'aberta' | 'sugerida' | 'recusada' {
  if (sugestao.situacao === 'sugerida' || sugestao.situacao === 'recusada') return sugestao.situacao;
  return 'aberta';
}

function sugestaoDaTela(sugestao: SugestaoLida): SugestaoDaTelaDeRotina {
  const situacao = situacaoDa(sugestao);
  const repetida = sugestao.regra === 'distribuicao_repetida';
  const aberta = situacao === 'aberta';
  return {
    id: sugestao.id,
    origem: 'regra',
    rotuloDaOrigem: ROTULO_DA_REGRA[sugestao.regra] ?? 'Regra',
    titulo: sugestao.titulo,
    descricao: sugestao.descricao,
    destaque: sugestao.destaque,
    sugestaoRotulo: ROTULO_DA_SUGESTAO[situacao] ?? 'Sugestão',
    sugestaoTexto: sugestao.sugestao,
    acaoPrincipal: aberta ? (repetida ? SUGERIR_ANULAR : SUGERIR_CORRECAO) : '',
    acoesSecundarias: aberta ? [DESCARTAR] : [],
    situacao,
    pedeValor: repetida ? 'nao' : 'sim',
    motivoDaFazenda: situacao === 'recusada' ? (sugestao.motivo ?? null) : null,
  };
}

function diaCurto(dia: string): string {
  const [, mes, diaDoMes] = dia.split('-');
  return `${diaDoMes ?? ''}/${mes ?? ''}`;
}

function lancamentoParaMarcar(distribuicao: DistribuicaoLida): LancamentoParaMarcarDaTelaDeRotina {
  const payload = typeof distribuicao.payload === 'object' && distribuicao.payload !== null ? distribuicao.payload : {};
  const sacos: unknown = Reflect.get(payload, 'sacos');
  const quantos = typeof sacos === 'number' ? `${String(sacos)} sacos` : 'sem sacos';
  return { id: distribuicao.id, rotulo: `Distribuição de ${diaCurto(distribuicao.dia_fato)} · ${quantos}` };
}

export function sugestoesDaRotina(
  sugestoes: readonly SugestaoLida[],
  distribuicoes: readonly DistribuicaoLida[] = [],
): DadosDasSugestoesDaTelaDeRotina {
  return {
    sugestoes: sugestoes.map(sugestaoDaTela),
    lancamentosParaMarcar: distribuicoes.map(lancamentoParaMarcar),
  };
}

import type { ParametrosDaSaude, FaixasDaSaude } from '../derivados/saude.ts';
import type { DocumentoVersionado } from '../documento-versionado/documentoVersionado.ts';
import type { MedidaDoItem } from './medidaDoItem.ts';

export const TIPOS_DE_PADRAO_DOCUMENTAL = [
  'fatores',
  'modelos_sanitarios',
  'metas',
  'alertas',
  'saude',
  'roteiro_visita',
  'recomendacoes',
  'pops',
  'trilha',
] as const;

export type TipoDePadraoDocumental = (typeof TIPOS_DE_PADRAO_DOCUMENTAL)[number];

export const ESTADOS_DA_FAIXA = ['ok', 'warning', 'danger'] as const;
export const GRAVIDADES_DO_ALERTA_PADRAO = ['warning', 'danger'] as const;
export const GRUPOS_DE_INDICADOR = ['nucleo', 'opcional'] as const;
export const BLOCOS_DO_POP = ['texto', 'passo', 'atencao'] as const;
export const SIM_OU_NAO = ['sim', 'nao'] as const;

export type SimOuNao = (typeof SIM_OU_NAO)[number];

export type FatorDoEscore = { readonly escore: number; readonly rotulo: string; readonly fator: number };

export type ToleranciaDoSuplemento = {
  readonly id: string;
  readonly suplemento: string;
  readonly minimo: number;
  readonly maximo: number;
  readonly observacao: string;
};

export type ConteudoDosFatores = {
  readonly tipo: 'fatores';
  readonly fatores: ReadonlyArray<FatorDoEscore>;
  readonly tolerancias: ReadonlyArray<ToleranciaDoSuplemento>;
};

export type ItemDoModeloSanitario = {
  readonly id: string;
  readonly procedimento: string;
  readonly publico: string;
  readonly meses: string;
  readonly obrigatoriedade: string;
};

export type ConteudoDosModelosSanitarios = {
  readonly tipo: 'modelos_sanitarios';
  readonly itens: ReadonlyArray<ItemDoModeloSanitario>;
};

export type FaixaDoIndicador = {
  readonly estado: (typeof ESTADOS_DA_FAIXA)[number];
  readonly texto: string;
  readonly peso: number;
};

export type IndicadorDoPadrao = {
  readonly id: string;
  readonly nome: string;
  readonly unidade: string;
  readonly logica: string;
  readonly grupo: (typeof GRUPOS_DE_INDICADOR)[number];
  readonly faixas: ReadonlyArray<FaixaDoIndicador>;
};

export type ConteudoDasMetas = { readonly tipo: 'metas'; readonly indicadores: ReadonlyArray<IndicadorDoPadrao> };

export type AlertaDoPadrao = {
  readonly id: string;
  readonly alerta: string;
  readonly limite: string;
  readonly gravidade: (typeof GRAVIDADES_DO_ALERTA_PADRAO)[number];
  readonly prazo: string;
};

export type ConteudoDosAlertas = { readonly tipo: 'alertas'; readonly itens: ReadonlyArray<AlertaDoPadrao> };

export type PesoDaNotaDeSaude = {
  readonly id: string;
  readonly rotulo: string;
  readonly percentual: number;
  readonly restricao: string;
};

export type TempoDoPadrao = { readonly rotulo: string; readonly horas: string };

export type ConteudoDaSaude = {
  readonly tipo: 'saude';
  readonly pesos: ReadonlyArray<PesoDaNotaDeSaude>;
  readonly faixas?: FaixasDaSaude | undefined;
  readonly parametros?: ParametrosDaSaude | undefined;
  readonly tempos: ReadonlyArray<TempoDoPadrao>;
  readonly capacidades: ReadonlyArray<TempoDoPadrao>;
};

export type ItemDoRoteiroDeVisita = {
  readonly id: string;
  readonly pergunta: string;
  readonly tipo: string;
  readonly detalheDoTipo: string;
  readonly marca: string;
  readonly sugereAcao: SimOuNao;
  readonly fotoObrigatoria: SimOuNao;
  readonly recomendacaoLigada: string;
  readonly medida?: MedidaDoItem | null | undefined;
};

export type SecaoDoRoteiroDeVisita = {
  readonly id: string;
  readonly titulo: string;
  readonly itens: ReadonlyArray<ItemDoRoteiroDeVisita>;
};

export type ConteudoDoRoteiroDeVisita = {
  readonly tipo: 'roteiro_visita';
  readonly tiposDeResposta: ReadonlyArray<string>;
  readonly secoes: ReadonlyArray<SecaoDoRoteiroDeVisita>;
};

export type RecomendacaoDoPadrao = {
  readonly id: string;
  readonly titulo: string;
  readonly area: string;
  readonly gatilho: string;
  readonly texto: string;
};

export type ConteudoDasRecomendacoes = {
  readonly tipo: 'recomendacoes';
  readonly itens: ReadonlyArray<RecomendacaoDoPadrao>;
};

export type BlocoDoProcedimento =
  | { readonly tipo: 'texto'; readonly texto: string }
  | { readonly tipo: 'passo'; readonly texto: string; readonly foto: string }
  | { readonly tipo: 'atencao'; readonly texto: string };

export type ProcedimentoOperacional = {
  readonly codigo: string;
  readonly titulo: string;
  readonly blocos: ReadonlyArray<BlocoDoProcedimento>;
  readonly moduloDoCampo: string;
  readonly quemVe: ReadonlyArray<string>;
  readonly midia: string;
  readonly vinculo: string;
  readonly telas?: ReadonlyArray<string> | undefined;
};

export type ConteudoDosPops = { readonly tipo: 'pops'; readonly pops: ReadonlyArray<ProcedimentoOperacional> };

export type ArtigoDoPadrao = {
  readonly id: string;
  readonly titulo: string;
  readonly trilha: string;
  readonly publico: string;
};

export type ConteudoDaTrilha = { readonly tipo: 'trilha'; readonly artigos: ReadonlyArray<ArtigoDoPadrao> };

export type ConteudoDoPadraoDocumental =
  | ConteudoDosFatores
  | ConteudoDosModelosSanitarios
  | ConteudoDasMetas
  | ConteudoDosAlertas
  | ConteudoDaSaude
  | ConteudoDoRoteiroDeVisita
  | ConteudoDasRecomendacoes
  | ConteudoDosPops
  | ConteudoDaTrilha;

export type ConteudoDoTipo<T extends TipoDePadraoDocumental> = Extract<ConteudoDoPadraoDocumental, { tipo: T }>;

export type DocumentoDoPadraoDocumental = DocumentoVersionado<ConteudoDoPadraoDocumental>;

export const VERSAO_REGRA_DOS_PADROES_DOCUMENTAIS = 1;

const CONTEUDO_VAZIO: { readonly [T in TipoDePadraoDocumental]: ConteudoDoTipo<T> } = {
  fatores: { tipo: 'fatores', fatores: [], tolerancias: [] },
  modelos_sanitarios: { tipo: 'modelos_sanitarios', itens: [] },
  metas: { tipo: 'metas', indicadores: [] },
  alertas: { tipo: 'alertas', itens: [] },
  saude: { tipo: 'saude', pesos: [], tempos: [], capacidades: [] },
  roteiro_visita: { tipo: 'roteiro_visita', tiposDeResposta: [], secoes: [] },
  recomendacoes: { tipo: 'recomendacoes', itens: [] },
  pops: { tipo: 'pops', pops: [] },
  trilha: { tipo: 'trilha', artigos: [] },
};

export function conteudoVazioDoPadrao<T extends TipoDePadraoDocumental>(tipo: T): ConteudoDoTipo<T> {
  return CONTEUDO_VAZIO[tipo];
}

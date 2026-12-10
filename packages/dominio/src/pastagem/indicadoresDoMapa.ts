export type IndicadorDoMapa = 'lotacao' | 'condicao' | 'invasoras' | 'descanso' | 'lote';

export type CorDoIndicador = 'verde' | 'amarelo' | 'vermelho' | 'cinza';

export type FaixaDoMapa = { readonly cor: CorDoIndicador; readonly palavra: string };

export type EntradaDoIndicador = {
  readonly relacaoCargaSuporte: number | null;
  readonly condicao: 'boa' | 'media' | 'ruim' | null;
  readonly infestacao: number | null;
  readonly diasDeDescanso: number | null;
  readonly lote: string | null;
};

type FaixaDaCondicao = { readonly condicao: 'boa' | 'media' | 'ruim'; readonly faixa: FaixaDoMapa };

type FaixaDaInvasao = { readonly ate: number; readonly faixa: FaixaDoMapa };

const LIMITE_DE_ATENCAO_DA_LOTACAO = 1.1;
const LIMITE_DA_INVASAO_BAIXA = 1;
const LIMITE_DA_INVASAO_MEDIA = 3;
const LIMITE_DO_DESCANSO_CURTO = 30;

const ROTULOS: Readonly<Record<IndicadorDoMapa, string>> = {
  lotacao: 'Lotação × suporte',
  condicao: 'Condição do pasto',
  invasoras: 'Invasoras',
  descanso: 'Descanso',
  lote: 'Lote · categoria',
};

const FAIXAS_DA_CONDICAO: ReadonlyArray<FaixaDaCondicao> = [
  { condicao: 'boa', faixa: { cor: 'verde', palavra: 'Boa' } },
  { condicao: 'media', faixa: { cor: 'amarelo', palavra: 'Média' } },
  { condicao: 'ruim', faixa: { cor: 'vermelho', palavra: 'Ruim' } },
];

const FAIXAS_DA_INVASAO: ReadonlyArray<FaixaDaInvasao> = [
  { ate: LIMITE_DA_INVASAO_BAIXA, faixa: { cor: 'verde', palavra: 'Baixa (0–1)' } },
  { ate: LIMITE_DA_INVASAO_MEDIA, faixa: { cor: 'amarelo', palavra: 'Média (2–3)' } },
  { ate: Number.POSITIVE_INFINITY, faixa: { cor: 'vermelho', palavra: 'Alta (4–5)' } },
];

const SEM_BASE: FaixaDoMapa = { cor: 'cinza', palavra: 'Sem avaliação' };

export const INDICADORES_DO_MAPA: ReadonlyArray<{ readonly indicador: IndicadorDoMapa; readonly rotulo: string }> = [
  { indicador: 'lotacao', rotulo: ROTULOS.lotacao },
  { indicador: 'condicao', rotulo: ROTULOS.condicao },
  { indicador: 'invasoras', rotulo: ROTULOS.invasoras },
  { indicador: 'descanso', rotulo: ROTULOS.descanso },
  { indicador: 'lote', rotulo: ROTULOS.lote },
];

export function rotuloDoIndicador(indicador: IndicadorDoMapa): string {
  return ROTULOS[indicador];
}

export function classificarPeloIndicador(indicador: IndicadorDoMapa, entrada: EntradaDoIndicador): FaixaDoMapa {
  switch (indicador) {
    case 'lotacao':
      return faixaDaLotacao(entrada.relacaoCargaSuporte);
    case 'condicao':
      return faixaDaCondicao(entrada.condicao);
    case 'invasoras':
      return faixaDaInvasao(entrada.infestacao);
    case 'descanso':
      return faixaDoDescanso(entrada.diasDeDescanso);
    case 'lote':
      return faixaDoLote(entrada.lote);
  }
}

export function legendaDoIndicador(indicador: IndicadorDoMapa): ReadonlyArray<FaixaDoMapa> {
  switch (indicador) {
    case 'lotacao':
      return [
        { cor: 'verde', palavra: 'Dentro do suporte' },
        { cor: 'amarelo', palavra: 'Atenção' },
        { cor: 'vermelho', palavra: 'Acima do suporte' },
      ];
    case 'condicao':
      return FAIXAS_DA_CONDICAO.map(({ faixa }) => faixa);
    case 'invasoras':
      return FAIXAS_DA_INVASAO.map(({ faixa }) => faixa);
    case 'descanso':
      return [
        { cor: 'verde', palavra: 'Livre' },
        { cor: 'amarelo', palavra: 'Em descanso' },
        { cor: 'vermelho', palavra: 'Descanso longo' },
      ];
    case 'lote':
      return [
        { cor: 'verde', palavra: 'Com lote' },
        { cor: 'cinza', palavra: 'Sem lote' },
      ];
  }
}

function faixaDaLotacao(relacao: number | null): FaixaDoMapa {
  if (relacao === null || relacao < 0) return { cor: 'vermelho', palavra: 'Sem suporte' };
  if (relacao <= 1) return { cor: 'verde', palavra: 'Dentro do suporte' };
  if (relacao <= LIMITE_DE_ATENCAO_DA_LOTACAO) return { cor: 'amarelo', palavra: 'Atenção' };
  return { cor: 'vermelho', palavra: 'Acima do suporte' };
}

function faixaDaCondicao(condicao: 'boa' | 'media' | 'ruim' | null): FaixaDoMapa {
  return FAIXAS_DA_CONDICAO.find((faixa) => faixa.condicao === condicao)?.faixa ?? SEM_BASE;
}

function faixaDaInvasao(infestacao: number | null): FaixaDoMapa {
  if (infestacao === null || !Number.isFinite(infestacao) || infestacao < 0) return SEM_BASE;
  return FAIXAS_DA_INVASAO.find((faixa) => infestacao <= faixa.ate)?.faixa ?? SEM_BASE;
}

function faixaDoDescanso(dias: number | null): FaixaDoMapa {
  if (dias === null || dias <= 0) return { cor: 'verde', palavra: 'Livre' };
  if (dias <= LIMITE_DO_DESCANSO_CURTO) return { cor: 'amarelo', palavra: 'Em descanso' };
  return { cor: 'vermelho', palavra: 'Descanso longo' };
}

function faixaDoLote(lote: string | null): FaixaDoMapa {
  return lote === null || lote.trim() === ''
    ? { cor: 'cinza', palavra: 'Sem lote' }
    : { cor: 'verde', palavra: 'Com lote' };
}

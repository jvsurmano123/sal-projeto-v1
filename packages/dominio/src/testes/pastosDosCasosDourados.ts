import {
  fracaoDeTeste,
  hectaresDeTeste,
  parametrosDaForrageiraDeTeste,
  parametrosDeManejoDeTeste,
  parametrosDoPastoDeTeste,
  suporteNasEpocasDeTeste,
} from '.';

export const CASAS_DECIMAIS_DOS_CASOS_DOURADOS = 6;

export const MANEJO_DA_FAZENDA_EXEMPLO = parametrosDeManejoDeTeste({
  ofertaDeForragemNasAguas: 0.05,
  ofertaDeForragemNaSeca: 0.05,
  consumoDoPesoVivo: 0.025,
  faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
  mesDeInicioDasAguas: 11,
  materiaSecaDaSilagem: 0.33,
  toneladasDeSilagemPorHectare: 40,
});

export const PADRAO_DO_BRAQUIARAO = {
  forrageira: parametrosDaForrageiraDeTeste({
    producaoPotencial: 11000,
    diferimento: 6500,
    densidadeEmKgMsPorCm: 90,
    diasDeSafra: 150,
    alturas: { entradaEmCm: 45, saidaEmCm: 25 },
  }),
  manejoDaFazenda: MANEJO_DA_FAZENDA_EXEMPLO,
};

export const PARAMETROS_DO_PASTO_01 = parametrosDoPastoDeTeste(PADRAO_DO_BRAQUIARAO);

export const PARAMETROS_DO_PASTO_17 = parametrosDoPastoDeTeste(PADRAO_DO_BRAQUIARAO, {
  justificativa: 'Pasto 17 em baixada úmida produz menos que a tabela',
  valores: { producaoPotencial: 9500, diferimento: 4000 },
});

export const PRODUCAO_DO_ANO_INTEIRA = fracaoDeTeste(1);

export const FAIXAS_DE_LOTACAO_DA_PLANILHA = MANEJO_DA_FAZENDA_EXEMPLO.faixasDeLotacao;

export const SUPORTE_DO_PASTO_01 = suporteNasEpocasDeTeste({
  nasAguas: 600,
  naSeca: 604.6511627906976,
  mediaDoAno: 602.7397260273973,
});

export const SUPORTE_DO_PASTO_17 = suporteNasEpocasDeTeste({
  nasAguas: 733.3333333333333,
  naSeca: 372.09302325581393,
  mediaDoAno: 520.5479452054794,
});

const AREA_EFETIVA_DOS_PASTOS_DA_FAZENDA_EXEMPLO = {
  pasto01: 5.994000000000001,
  pasto02: 6.327,
  pasto03: 6.327,
  pasto04: 6.327,
  pasto05: 6.327,
  pasto06: 6.327,
  pasto07: 6.327,
  pasto08: 6.327,
  pasto09: 4.3035,
  pasto10: 4.3035,
  pasto11: 4.3035,
  pasto12: 4.3035,
  pasto13: 4.3035,
  pasto14: 4.3035,
  pasto15: 4.3035,
  pasto16: 4.3035,
  pasto17: 11.616,
  pasto18: 11.616,
  pasto19: 15.488,
  pasto20: 4.114,
  pasto21: 5.445,
  pasto22: 3.63,
  pasto23: 5.808,
  pasto24: 2.55,
  pasto25: 7.865,
  pasto26: 3.388,
  pasto27: 9.438,
  pasto28: 7.744,
  pasto29: 8.712,
  pasto30: 13.068,
  pasto31: 27.104000000000003,
  pasto32: 27.104000000000003,
  pasto33: 10.89,
  pasto34: 12.584,
  pasto35: 15.972,
  pasto36: 34.848,
};

const ULTIMO_PASTO_COM_O_SUPORTE_DO_PASTO_01 = 16;

export const PASTOS_DA_FAZENDA_EXEMPLO = Object.values(AREA_EFETIVA_DOS_PASTOS_DA_FAZENDA_EXEMPLO).map(
  (area, indice) => ({
    areaEfetiva: hectaresDeTeste(area),
    suporte: indice < ULTIMO_PASTO_COM_O_SUPORTE_DO_PASTO_01 ? SUPORTE_DO_PASTO_01 : SUPORTE_DO_PASTO_17,
  }),
);

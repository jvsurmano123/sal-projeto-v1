import { fracaoDeTeste, parametrosDaForrageiraDeTeste, parametrosDeManejoDeTeste, parametrosDoPastoDeTeste } from '.';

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

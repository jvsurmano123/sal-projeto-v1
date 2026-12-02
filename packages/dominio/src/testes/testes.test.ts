import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import {
  cabecasDeTeste,
  curvaDeGanhoDeTeste,
  diaDeTeste,
  fracaoDeTeste,
  fusoDeTeste,
  gramasPorCabecaDiaDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  kgPvPorHaDeTeste,
  diasDeTeste,
  mesDoAnoDeTeste,
  parametrosDaForrageiraDeTeste,
  parametrosDeManejoDeTeste,
  pesoDoSacoDeTeste,
  pesoMedioDeTeste,
  quilosDeTeste,
  reaisPorKgDeTeste,
  suporteNasEpocasDeTeste,
  tabelaDeUaDeReferenciaDeTeste,
  tamanhoMaximoDeLoteDeTeste,
  vedacaoDeTeste,
} from '.';

const BRAQUIARAO = {
  producaoPotencial: 11000,
  diferimento: 6500,
  densidadeEmKgMsPorCm: 90,
  diasDeSafra: 150,
  alturas: 'sem_altura',
} as const;

const MANEJO = {
  ofertaDeForragemNasAguas: 0.05,
  ofertaDeForragemNaSeca: 0.05,
  consumoDoPesoVivo: 0.025,
  faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
  mesDeInicioDasAguas: 11,
  materiaSecaDaSilagem: 0.33,
  toneladasDeSilagemPorHectare: 40,
};

const TAMANHO_MAXIMO = { bezerros: 240, garrotes: 120, engorda: 80, bezerras: 360, novilhas_vacas: 180 };

const UA_DE_REFERENCIA = {
  bezerro_mamando: 0.25,
  bezerra_mamando: 0.25,
  bezerro_desmamado: 0.45,
  bezerra_desmamada: 0.45,
  garrote: 0.7,
  tourinho: 0.75,
  novilha: 0.65,
  boi_magro: 0.95,
  novilha_erada: 0.8,
  boi_terminacao: 1.15,
  vaca_solteira: 1,
  vaca_prenhe: 1.05,
  vaca_com_cria: 1,
  primipara: 0.95,
  vaca_descarte: 1,
  touro: 1.6,
  touro_descarte: 1.6,
  rufiao: 1.1,
};

const CURVA_DO_REPASSE = {
  ganhoAnualPorCabeca: 6,
  pesoDeSaidaEmQuilos: 525,
  distribuicaoMensal: [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15],
};

describe('ENG-101 · fábricas de teste do domínio compartilhado', () => {
  it('diaDeTeste cria o dia da fazenda pelo texto AAAA-MM-DD', () => {
    expect(diaDeTeste('2026-11-28')).toBe('2026-11-28');
  });

  it('instanteDeTeste lê o instante ISO com fuso explícito', () => {
    expect(instanteDeTeste('2026-11-29T03:30:00Z')).toBe(Date.UTC(2026, 10, 29, 3, 30));
    expect(instanteDeTeste('2026-11-28T23:30:00-04:00')).toBe(Date.UTC(2026, 10, 29, 3, 30));
  });

  it('fusoDeTeste cria o fuso IANA', () => {
    expect(fusoDeTeste('America/Cuiaba')).toBe('America/Cuiaba');
  });

  it('idDeEventoDeTeste gera uuid v7 fixo e ordenado pelo número', () => {
    expect(idDeEventoDeTeste(1)).toBe('00000000-0000-7000-8000-000000000001');
    expect(idDeEventoDeTeste(2) > idDeEventoDeTeste(1)).toBe(true);
  });

  it('cabecasDeTeste, kgPvPorHaDeTeste e pesoMedioDeTeste criam os objetos de valor do núcleo', () => {
    expect(cabecasDeTeste(111)).toBe(111);
    expect(kgPvPorHaDeTeste(448.92)).toBe(448.92);
    expect(pesoMedioDeTeste(240, 'estimado')).toEqual({ quilos: 240, origem: 'estimado' });
  });

  it('parametrosDaForrageiraDeTeste e parametrosDeManejoDeTeste criam os padrões de manejo validados', () => {
    expect(parametrosDaForrageiraDeTeste(BRAQUIARAO).producaoPotencial).toBe(11000);
    expect(parametrosDeManejoDeTeste(MANEJO).consumoDoPesoVivo).toBe(0.025);
  });

  it('fracaoDeTeste, tamanhoMaximoDeLoteDeTeste e tabelaDeUaDeReferenciaDeTeste criam os padrões de rebanho validados', () => {
    expect(fracaoDeTeste(0.97)).toBe(0.97);
    expect(tamanhoMaximoDeLoteDeTeste(TAMANHO_MAXIMO).garrotes).toBe(120);
    expect(tabelaDeUaDeReferenciaDeTeste(UA_DE_REFERENCIA).garrote).toBe(0.7);
  });

  it('mesDoAnoDeTeste, diasDeTeste e curvaDeGanhoDeTeste criam o mês, os dias e a curva de ganho validada', () => {
    expect(mesDoAnoDeTeste(12)).toBe(12);
    expect(diasDeTeste(150)).toBe(150);
    expect(curvaDeGanhoDeTeste(CURVA_DO_REPASSE).ganhoAnualPorCabeca).toBe(6);
  });

  it('suporteNasEpocasDeTeste e vedacaoDeTeste criam o suporte das épocas e a vedação do pasto', () => {
    expect(suporteNasEpocasDeTeste({ nasAguas: 600, naSeca: 604.65, mediaDoAno: 602.74 })).toEqual({
      nasAguas: 600,
      naSeca: 604.65,
      mediaDoAno: 602.74,
    });
    expect(vedacaoDeTeste('2026-12-01', '2027-04-15')).toEqual({ inicio: '2026-12-01', fim: '2027-04-15' });
  });

  it('mesDoAnoDeTeste, gramasPorCabecaDiaDeTeste, quilosDeTeste, pesoDoSacoDeTeste e reaisPorKgDeTeste criam os valores do PAN', () => {
    expect([
      mesDoAnoDeTeste(7),
      gramasPorCabecaDiaDeTeste(100),
      quilosDeTeste(1221.4),
      pesoDoSacoDeTeste(25),
      reaisPorKgDeTeste(2.8),
    ]).toEqual([7, 100, 1221.4, 25, 2.8]);
  });

  it.each([
    ['mês 13', () => mesDoAnoDeTeste(13)],
    ['dias negativos', () => diasDeTeste(-1)],
    ['curva que não soma 1', () => curvaDeGanhoDeTeste({ ...CURVA_DO_REPASSE, distribuicaoMensal: [0.5] })],
    ['g/cab/dia zero', () => gramasPorCabecaDiaDeTeste(0)],
    ['quilos negativos', () => quilosDeTeste(-1)],
    ['saco de 0 kg', () => pesoDoSacoDeTeste(0)],
    ['R$/kg negativo', () => reaisPorKgDeTeste(-1)],
    ['vedação com fim antes do início', () => vedacaoDeTeste('2027-04-15', '2026-12-01')],
    ['fração acima de 1', () => fracaoDeTeste(1.2)],
    ['tamanho máximo zero', () => tamanhoMaximoDeLoteDeTeste({ ...TAMANHO_MAXIMO, engorda: 0 })],
    ['UA de referência zero', () => tabelaDeUaDeReferenciaDeTeste({ ...UA_DE_REFERENCIA, garrote: 0 })],
    ['diferimento acima da produção', () => parametrosDaForrageiraDeTeste({ ...BRAQUIARAO, diferimento: 12000 })],
    ['OF zero', () => parametrosDeManejoDeTeste({ ...MANEJO, ofertaDeForragemNasAguas: 0 })],
    ['cabeças fracionadas', () => cabecasDeTeste(1.5)],
    ['kg PV/ha negativo', () => kgPvPorHaDeTeste(-1)],
    ['peso médio zero', () => pesoMedioDeTeste(0, 'pesagem')],
    ['dia inválido', () => diaDeTeste('2026-02-30')],
    ['instante sem fuso', () => instanteDeTeste('2026-11-29T03:30:00')],
    ['instante ilegível', () => instanteDeTeste('ontem')],
    ['instante com hora 24', () => instanteDeTeste('2026-11-29T24:00Z')],
    ['fuso inválido', () => fusoDeTeste('America/Atlantida')],
    ['número de id negativo', () => idDeEventoDeTeste(-1)],
  ])('falha alto com %s, para o teste não seguir com dado errado', (_caso, criar) => {
    expect(criar).toThrow(ErroInterno);
  });
});

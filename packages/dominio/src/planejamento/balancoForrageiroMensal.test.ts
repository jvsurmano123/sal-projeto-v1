import { describe, expect, it } from 'vitest';
import { criarDias } from '../compartilhado/dias.ts';
import { criarMesDoAno } from '../compartilhado/mesDoAno.ts';
import { calendarioDasEpocas, type CalendarioDasEpocas } from './calendarioDasEpocas.ts';
import { MANEJO_DA_FAZENDA_EXEMPLO, SUPORTE_DO_PASTO_01 } from '../testes/pastosDosCasosDourados.ts';
import {
  cabecasDeTeste,
  curvaDeGanhoDeTeste,
  hectaresDeTeste,
  mesDoAnoDeTeste,
  pesoMedioDeTeste,
  tabelaDeUaDeReferenciaDeTeste,
  vedacaoDeTeste,
} from '../testes/index.ts';
import {
  balancoForrageiroMensal,
  pesoVivoDosLotesPorMes,
  type AreaIntegradaNoBalanco,
  type EntradaDoPlanoTatico,
} from './balancoForrageiroMensal.ts';
import type { LoteNoBalanco, ManejoDoBalanco, PastoNoBalanco } from './balancoForrageiro.ts';
import type { Epoca } from '../pastagem/epoca.ts';

const DISTRIBUICAO_DA_SPEC_0005 = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0.0, 0.04, 0.09, 0.15];

const CURVA_BOI = curvaDeGanhoDeTeste({
  ganhoAnualPorCabeca: 5.5,
  pesoDeSaidaEmQuilos: 525,
  distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005,
});

const TABELA_UA = tabelaDeUaDeReferenciaDeTeste({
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
});

const MANEJO: ManejoDoBalanco = {
  consumoDoPesoVivo: MANEJO_DA_FAZENDA_EXEMPLO.consumoDoPesoVivo,
  materiaSecaDaSilagem: MANEJO_DA_FAZENDA_EXEMPLO.materiaSecaDaSilagem,
  toneladasDeSilagemPorHectare: MANEJO_DA_FAZENDA_EXEMPLO.toneladasDeSilagemPorHectare,
};

const PASTO_01: PastoNoBalanco = {
  areaEfetiva: hectaresDeTeste(5.994),
  suporte: SUPORTE_DO_PASTO_01,
  vedacoes: [],
};

function calendario(): CalendarioDasEpocas {
  const mes = criarMesDoAno(MANEJO_DA_FAZENDA_EXEMPLO.mesDeInicioDasAguas);
  const dias = criarDias(150);
  if (!mes.ok || !dias.ok) throw new Error('calendário de teste inválido');
  const resultado = calendarioDasEpocas({ ano: 2027, mesDeInicioDasAguas: mes.valor, diasDeSafra: dias.valor });
  if (!resultado.ok) throw new Error('calendário de teste inválido');
  return resultado.valor;
}

function loteDeBois(): LoteNoBalanco {
  return {
    cabecas: cabecasDeTeste(20),
    categoria: 'boi_terminacao',
    pesoMedio: pesoMedioDeTeste(450, 'pesagem'),
    curva: CURVA_BOI,
    mesInicial: mesDoAnoDeTeste(1),
  };
}

type SomaDaEpoca = {
  readonly meses: ReturnType<typeof balancoForrageiroMensal>;
  readonly calendarioDoAno: CalendarioDasEpocas;
  readonly epoca: Epoca;
  readonly campo: 'ofertaEmKgMs' | 'demandaEmKgMs' | 'saldoEmKgMs';
};

function somaDaEpoca({ meses, calendarioDoAno, epoca, campo }: SomaDaEpoca) {
  return meses
    .filter((mes) => calendarioDoAno.epocas[epoca].meses.includes(mes.mes))
    .reduce((soma, mes) => soma + mes[campo], 0);
}

function mesDe(meses: ReturnType<typeof balancoForrageiroMensal>, numero: number) {
  const mes = meses.find((candidato) => candidato.mes === numero);
  if (mes === undefined) throw new Error(`mês ${String(numero)} ausente no balanço`);
  return mes;
}

describe('D-101 · D-104 · D-105 · balanço forrageiro mês a mês, em kg de MS', () => {
  it('BF-01 a BF-06 · soma dos meses de cada época bate com os casos dourados da spec 0005', () => {
    const calendarioDoAno = calendario();
    const meses = balancoForrageiroMensal({
      calendario: calendarioDoAno,
      manejo: MANEJO,
      pastos: [PASTO_01],
      lotes: [loteDeBois()],
      areasIntegradas: [],
      entradasDoPlanoTatico: [],
      tabelaDeUa: TABELA_UA,
    });

    expect(meses).toHaveLength(12);
    expect(somaDaEpoca({ meses, calendarioDoAno, epoca: 'aguas', campo: 'ofertaEmKgMs' })).toBeCloseTo(13_486.5, 6);
    expect(somaDaEpoca({ meses, calendarioDoAno, epoca: 'seca', campo: 'ofertaEmKgMs' })).toBeCloseTo(19_480.5, 6);
    expect(somaDaEpoca({ meses, calendarioDoAno, epoca: 'aguas', campo: 'demandaEmKgMs' })).toBeCloseTo(21_487.5, 6);
    const saldoDasAguas = somaDaEpoca({ meses, calendarioDoAno, epoca: 'aguas', campo: 'saldoEmKgMs' });
    expect(saldoDasAguas).toBeCloseTo(-8_001, 6);
    const deficitDasAguas = -saldoDasAguas;
    expect(deficitDasAguas / 0.33 / 1000).toBeCloseTo(24.245454, 5);
    expect(deficitDasAguas / 0.33 / 1000 / 40).toBeCloseTo(0.606136, 5);
    expect(somaDaEpoca({ meses, calendarioDoAno, epoca: 'seca', campo: 'saldoEmKgMs' })).toBeCloseTo(19_480.5, 6);
  });

  it('o mês de déficit traz o equivalente em silagem e em hectares, e o mês de sobra não traz', () => {
    const meses = balancoForrageiroMensal({
      calendario: calendario(),
      manejo: MANEJO,
      pastos: [PASTO_01],
      lotes: [loteDeBois()],
      areasIntegradas: [],
      entradasDoPlanoTatico: [],
      tabelaDeUa: TABELA_UA,
    });
    const janeiro = mesDe(meses, 1);
    const agosto = mesDe(meses, 8);

    expect(janeiro.saldoEmKgMs).toBeLessThan(0);
    const silagem = janeiro.silagem ?? { deficitEmKgMs: 0, toneladas: 0, hectares: 0 };
    expect(silagem.toneladas).toBeCloseTo(-janeiro.saldoEmKgMs / 0.33 / 1000, 6);
    expect(silagem.hectares).toBeCloseTo(silagem.toneladas / 40, 6);
    expect(agosto.saldoEmKgMs).toBeGreaterThanOrEqual(0);
    expect(agosto.silagem).toBeNull();
  });

  it('D-104 · a área integrada entra na oferta só nos meses de pastejo', () => {
    const area: AreaIntegradaNoBalanco = {
      areaHa: 10,
      kgMsPorHa: 3_000,
      meses: ['pastejo', 'lavoura', 'livre', ...Array.from({ length: 9 }, () => 'livre' as const)],
    };
    const meses = balancoForrageiroMensal({
      calendario: calendario(),
      manejo: MANEJO,
      pastos: [],
      lotes: [],
      areasIntegradas: [area],
      entradasDoPlanoTatico: [],
      tabelaDeUa: TABELA_UA,
    });

    expect(meses[0]?.ofertaDasAreasKgMs).toBe(30_000);
    expect(meses[1]?.ofertaDasAreasKgMs).toBe(0);
    expect(meses.reduce((soma, mes) => soma + mes.ofertaDasAreasKgMs, 0)).toBe(30_000);
  });

  it('D-105 · cada cabeça que entra no Plano Tático sai do pasto no mês da entrada', () => {
    const lote: LoteNoBalanco = {
      cabecas: cabecasDeTeste(100),
      categoria: 'boi_terminacao',
      pesoMedio: pesoMedioDeTeste(300, 'pesagem'),
      curva: null,
      mesInicial: mesDoAnoDeTeste(1),
    };
    const entrada: EntradaDoPlanoTatico = {
      mesDeEntrada: mesDoAnoDeTeste(3),
      cabecas: cabecasDeTeste(20),
      categoria: 'boi_terminacao',
      pesoMedio: pesoMedioDeTeste(300, 'pesagem'),
    };
    const meses = balancoForrageiroMensal({
      calendario: calendario(),
      manejo: MANEJO,
      pastos: [],
      lotes: [lote],
      areasIntegradas: [],
      entradasDoPlanoTatico: [entrada],
      tabelaDeUa: TABELA_UA,
    });

    const fevereiro = meses.find((mes) => mes.mes === 2);
    const marco = meses.find((mes) => mes.mes === 3);
    const abril = meses.find((mes) => mes.mes === 4);

    expect(fevereiro?.demandaDoPlanoTaticoKgMs).toBe(0);
    expect(marco?.demandaDoPlanoTaticoKgMs).toBeCloseTo(-4_500, 6);
    expect(abril?.demandaDoPlanoTaticoKgMs).toBeCloseTo((-20 * 300 * 0.025 * 215) / 7, 6);
    expect(marco?.demandaEmKgMs).toBeCloseTo((fevereiro?.demandaEmKgMs ?? 0) - 4_500, 6);
    expect(marco?.planoTatico).toBe('informado');
  });

  it('D-1026 · entrada sem categoria nem peso usa o peso médio do rebanho no mês da entrada e sai estimada', () => {
    const lote: LoteNoBalanco = {
      cabecas: cabecasDeTeste(100),
      categoria: 'boi_terminacao',
      pesoMedio: pesoMedioDeTeste(300, 'pesagem'),
      curva: null,
      mesInicial: mesDoAnoDeTeste(1),
    };
    const meses = balancoForrageiroMensal({
      calendario: calendario(),
      manejo: MANEJO,
      pastos: [],
      lotes: [lote],
      areasIntegradas: [],
      entradasDoPlanoTatico: [{ mesDeEntrada: mesDoAnoDeTeste(3), cabecas: cabecasDeTeste(20) }],
      tabelaDeUa: TABELA_UA,
    });

    expect(mesDe(meses, 2).planoTatico).toBe('sem_entrada');
    expect(mesDe(meses, 3).planoTatico).toBe('estimado');
    expect(mesDe(meses, 3).demandaDoPlanoTaticoKgMs).toBeCloseTo(-4_500, 6);
  });

  it('D-1026 · D-043 · sem rebanho no mês da entrada para tirar a média, o mês fica sem base e sem silagem', () => {
    const meses = balancoForrageiroMensal({
      calendario: calendario(),
      manejo: MANEJO,
      pastos: [],
      lotes: [],
      areasIntegradas: [],
      entradasDoPlanoTatico: [{ mesDeEntrada: mesDoAnoDeTeste(3), cabecas: cabecasDeTeste(20) }],
      tabelaDeUa: TABELA_UA,
    });

    expect(mesDe(meses, 3).planoTatico).toBe('sem_base');
    expect(mesDe(meses, 3).silagem).toBeNull();
    expect(mesDe(meses, 1).planoTatico).toBe('sem_entrada');
  });

  it('pasto vedado no mês não oferece forragem naquele mês', () => {
    const meses = balancoForrageiroMensal({
      calendario: calendario(),
      manejo: MANEJO,
      pastos: [{ ...PASTO_01, vedacoes: [vedacaoDeTeste('2027-11-01', '2027-11-30')] }],
      lotes: [],
      areasIntegradas: [],
      entradasDoPlanoTatico: [],
      tabelaDeUa: TABELA_UA,
    });

    expect(meses.find((mes) => mes.mes === 11)?.ofertaDosPastosKgMs).toBe(0);
    expect(meses.find((mes) => mes.mes === 10)?.ofertaDosPastosKgMs).toBeGreaterThan(0);
  });

  it('D-310 · o peso vivo de cada mês soma só os lotes que estão no rebanho naquele mês', () => {
    const doAno: LoteNoBalanco = {
      cabecas: cabecasDeTeste(100),
      categoria: 'boi_terminacao',
      pesoMedio: pesoMedioDeTeste(300, 'pesagem'),
      curva: null,
      mesInicial: mesDoAnoDeTeste(1),
    };
    const queEntraEmMaio: LoteNoBalanco = { ...doAno, cabecas: cabecasDeTeste(10), mesInicial: mesDoAnoDeTeste(5) };

    const pesos = pesoVivoDosLotesPorMes([doAno, queEntraEmMaio], TABELA_UA);

    expect(pesos).toHaveLength(12);
    expect(pesos[3]).toBe(30_000);
    expect(pesos[4]).toBe(33_000);
    expect(pesoVivoDosLotesPorMes([], TABELA_UA)[0]).toBeNull();
  });
});

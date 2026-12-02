import { describe, expect, it } from 'vitest';
import { criarDias } from '../compartilhado/dias.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';
import { cargaSuporteDaFazenda, type PastoNaLotacao } from '../pastagem/lotacao.ts';
import type { Epoca } from '../pastagem/epoca.ts';
import type { CategoriaAnimal } from '../rebanho/categoriaAnimal.ts';
import type { OrigemDoPeso } from '../rebanho/pesoMedio.ts';
import {
  cabecasDeTeste,
  curvaDeGanhoDeTeste,
  diaDeTeste,
  hectaresDeTeste,
  mesDoAnoDeTeste,
  parametrosDeManejoDeTeste,
  pesoMedioDeTeste,
  tabelaDeUaDeReferenciaDeTeste,
  vedacaoDeTeste,
} from '../testes/index.ts';
import {
  FAIXAS_DE_LOTACAO_DA_PLANILHA,
  MANEJO_DA_FAZENDA_EXEMPLO,
  PASTOS_DA_FAZENDA_EXEMPLO,
  SUPORTE_DO_PASTO_01,
  SUPORTE_DO_PASTO_17,
} from '../testes/pastosDosCasosDourados.ts';
import {
  balancoForrageiroPorEpoca,
  VERSAO_REGRA_DO_BALANCO_FORRAGEIRO,
  type BalancoForrageiro,
  type LoteNoBalanco,
  type PastoNoBalanco,
} from './balancoForrageiro.ts';
import { calendarioDasEpocas, type CalendarioDasEpocas } from './calendarioDasEpocas.ts';
import type { CurvaDeGanho } from './curvaDeGanho.ts';

const CASAS_DO_KG_MS = 6;

const DISTRIBUICAO_DA_SPEC_0005 = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

const BOI = curvaDeGanhoDeTeste({
  ganhoAnualPorCabeca: 5.5,
  pesoDeSaidaEmQuilos: 525,
  distribuicaoMensal: DISTRIBUICAO_DA_SPEC_0005,
});

const UA_DA_VERSAO_1 = tabelaDeUaDeReferenciaDeTeste({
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

const JANEIRO = mesDoAnoDeTeste(1);

function calendarioDe(ano: number): CalendarioDasEpocas {
  const diasDeSafra = criarDias(150);
  if (!diasDeSafra.ok) {
    throw new ErroInterno('dias de safra inválidos no teste');
  }
  const resultado = calendarioDasEpocas({
    ano,
    mesDeInicioDasAguas: MANEJO_DA_FAZENDA_EXEMPLO.mesDeInicioDasAguas,
    diasDeSafra: diasDeSafra.valor,
  });
  if (!resultado.ok) {
    throw new ErroInterno(`calendário inválido no teste: ${resultado.erro.codigo}`);
  }
  return resultado.valor;
}

const CALENDARIO_2027 = calendarioDe(2027);

const PASTO_01: PastoNoBalanco = {
  areaEfetiva: hectaresDeTeste(5.994000000000001),
  suporte: SUPORTE_DO_PASTO_01,
  vedacoes: [],
};

type LoteDeTeste = {
  readonly cabecas: number;
  readonly quilos?: number;
  readonly origem?: OrigemDoPeso;
  readonly curva?: CurvaDeGanho | null;
  readonly mesInicial?: MesDoAno;
  readonly categoria?: CategoriaAnimal;
};

function lote({
  cabecas,
  quilos,
  origem = 'pesagem',
  curva = null,
  mesInicial = JANEIRO,
  categoria = 'boi_terminacao',
}: LoteDeTeste): LoteNoBalanco {
  const base = { cabecas: cabecasDeTeste(cabecas), categoria, curva, mesInicial };
  return quilos === undefined ? base : { ...base, pesoMedio: pesoMedioDeTeste(quilos, origem) };
}

const BOIS_DO_BF_04 = lote({ cabecas: 20, quilos: 450, curva: BOI });

type CenarioDeTeste = {
  readonly pastos?: ReadonlyArray<PastoNoBalanco>;
  readonly lotes?: ReadonlyArray<LoteNoBalanco>;
  readonly calendario?: CalendarioDasEpocas;
  readonly manejo?: typeof MANEJO_DA_FAZENDA_EXEMPLO;
};

function balanco({
  pastos = [PASTO_01],
  lotes = [],
  calendario = CALENDARIO_2027,
  manejo = MANEJO_DA_FAZENDA_EXEMPLO,
}: CenarioDeTeste): BalancoForrageiro {
  return balancoForrageiroPorEpoca({ calendario, manejo, pastos, lotes, tabelaDeUa: UA_DA_VERSAO_1 });
}

describe('ENG-027 · versão da regra do balanço forrageiro', () => {
  it('começa na versão 1', () => {
    expect(VERSAO_REGRA_DO_BALANCO_FORRAGEIRO).toBe(1);
  });
});

describe('D-101 · D-911 · spec 0006 F-02 · oferta aproveitável do Pasto 01', () => {
  const resultado = balanco({});

  it('BF-01 · águas: (11.000 − 6.500) × 5,994 × 0,025 ÷ 0,05 = 13.486,5 kg MS (= 600 × 5,994 × 0,025 × 150)', () => {
    expect(resultado.aguas.ofertaEmKgMs).toBeCloseTo(13486.5, CASAS_DO_KG_MS);
  });

  it('BF-02 · seca: 6.500 × 5,994 × 0,5 = 19.480,5 kg MS', () => {
    expect(resultado.seca.ofertaEmKgMs).toBeCloseTo(19480.5, CASAS_DO_KG_MS);
  });

  it('a oferta da fazenda soma os pastos: Pasto 01 + Pasto 17 ((9.500 − 4.000) × 11,616 × 0,5 nas águas)', () => {
    const pasto17: PastoNoBalanco = {
      areaEfetiva: hectaresDeTeste(11.616),
      suporte: SUPORTE_DO_PASTO_17,
      vedacoes: [],
    };
    const comDoisPastos = balanco({ pastos: [PASTO_01, pasto17] });
    expect(comDoisPastos.aguas.ofertaEmKgMs).toBeCloseTo(13486.5 + (9500 - 4000) * 11.616 * 0.5, CASAS_DO_KG_MS);
    expect(comDoisPastos.seca.ofertaEmKgMs).toBeCloseTo(19480.5 + 4000 * 11.616 * 0.5, CASAS_DO_KG_MS);
  });

  it('fazenda sem pasto tem oferta 0 nas duas épocas', () => {
    const semPasto = balanco({ pastos: [] });
    expect(semPasto.aguas.ofertaEmKgMs).toBe(0);
    expect(semPasto.seca.ofertaEmKgMs).toBe(0);
  });
});

describe('D-917 · spec 0006 F-06 · pasto vedado perde a oferta dos dias vedados da época', () => {
  it('BF-07 · Pasto 01 vedado de 01/01 a 31/03: oferta das águas × 61 ÷ 151 dias livres; a seca não muda', () => {
    const vedado = balanco({ pastos: [{ ...PASTO_01, vedacoes: [vedacaoDeTeste('2027-01-01', '2027-03-31')] }] });
    expect(vedado.aguas.ofertaEmKgMs).toBeCloseTo((13486.5 * 61) / 151, CASAS_DO_KG_MS);
    expect(vedado.seca.ofertaEmKgMs).toBeCloseTo(19480.5, CASAS_DO_KG_MS);
  });

  it('vedado o ano todo: oferta 0 nas águas e na seca', () => {
    const vedado = balanco({ pastos: [{ ...PASTO_01, vedacoes: [vedacaoDeTeste('2026-12-01', '2028-01-31')] }] });
    expect(vedado.aguas.ofertaEmKgMs).toBe(0);
    expect(vedado.seca.ofertaEmKgMs).toBe(0);
  });

  it('vedação de outro ano não muda a oferta do ano do planejamento', () => {
    const vedado = balanco({ pastos: [{ ...PASTO_01, vedacoes: [vedacaoDeTeste('2026-01-01', '2026-12-31')] }] });
    expect(vedado.aguas.ofertaEmKgMs).toBeCloseTo(13486.5, CASAS_DO_KG_MS);
  });

  it('duas vedações que se cruzam não descontam o mesmo dia duas vezes', () => {
    const vedado = balanco({
      pastos: [
        {
          ...PASTO_01,
          vedacoes: [vedacaoDeTeste('2027-01-01', '2027-02-28'), vedacaoDeTeste('2027-02-01', '2027-03-31')],
        },
      ],
    });
    expect(vedado.aguas.ofertaEmKgMs).toBeCloseTo((13486.5 * 61) / 151, CASAS_DO_KG_MS);
  });
});

describe('D-102 · D-915 · spec 0006 F-03 e F-04 · demanda dos 20 bois de 450 kg em janeiro', () => {
  const resultado = balanco({ lotes: [BOIS_DO_BF_04] });

  it('BF-04 · águas: 20 × 0,025 × (450,0 + 476,4 + 506,1) × 30 = 21.487,5 kg MS; nov e dez não contam (o lote saiu em abril)', () => {
    expect(resultado.aguas.demandaEmKgMs).toBeCloseTo(21487.5, CASAS_DO_KG_MS);
  });

  it('BF-06 · seca: o lote sai em abril, no mês de saída já não conta, demanda 0 e saldo +19.480,5 kg MS', () => {
    expect(resultado.seca.demandaEmKgMs).toBe(0);
    expect(resultado.seca.saldoEmKgMs).toBeCloseTo(19480.5, CASAS_DO_KG_MS);
    expect(resultado.seca.silagem).toBeNull();
  });

  it('com pesagem, a origem do balanço é "pesagem"', () => {
    expect(resultado.aguas.origem).toBe('pesagem');
    expect(resultado.seca.origem).toBe('pesagem');
  });
});

describe('D-106 · spec 0006 F-05 · saldo e equivalente em silagem', () => {
  const resultado = balanco({ lotes: [BOIS_DO_BF_04] });

  it('BF-05 · saldo das águas = 13.486,5 − 21.487,5 = −8.001,0 kg MS', () => {
    expect(resultado.aguas.saldoEmKgMs).toBeCloseTo(-8001, CASAS_DO_KG_MS);
  });

  it('BF-05 · déficit de 8.001,0 kg MS → 24,25 t de silagem (33% MS) → 0,61 ha (40 t/ha)', () => {
    const { silagem } = resultado.aguas;
    expect(silagem?.deficitEmKgMs).toBeCloseTo(8001, CASAS_DO_KG_MS);
    expect(silagem?.toneladas).toBeCloseTo(8001 / 0.33 / 1000, 9);
    expect(silagem?.toneladas).toBeCloseTo(24.25, 2);
    expect(silagem?.hectares).toBeCloseTo(8001 / 0.33 / 1000 / 40, 9);
    expect(silagem?.hectares).toBeCloseTo(0.61, 2);
  });

  it('a referência de silagem é ajustável: 35% MS e 50 t/ha', () => {
    const manejo = parametrosDeManejoDeTeste({
      ...MANEJO_DA_FAZENDA_EXEMPLO,
      materiaSecaDaSilagem: 0.35,
      toneladasDeSilagemPorHectare: 50,
    });
    const { silagem } = balanco({ lotes: [BOIS_DO_BF_04], manejo }).aguas;
    expect(silagem?.toneladas).toBeCloseTo(8001 / 0.35 / 1000, 9);
    expect(silagem?.hectares).toBeCloseTo(8001 / 0.35 / 1000 / 50, 9);
  });

  it('saldo exatamente zero não tem déficit nem silagem', () => {
    const semPastoNemLote = balanco({ pastos: [], lotes: [] });
    expect(semPastoNemLote.seca.saldoEmKgMs).toBe(0);
    expect(semPastoNemLote.seca.silagem).toBeNull();
  });
});

describe('D-043 · D-140 · spec 0006 F-04 · peso de partida do lote', () => {
  it('lote sem curva mantém o peso o ano todo: 20 × 450 × 0,025 × 150 nas águas e × 215 na seca', () => {
    const resultado = balanco({ lotes: [lote({ cabecas: 20, quilos: 450 })] });
    expect(resultado.aguas.demandaEmKgMs).toBeCloseTo(20 * 450 * 0.025 * 150, CASAS_DO_KG_MS);
    expect(resultado.seca.demandaEmKgMs).toBeCloseTo(20 * 450 * 0.025 * 215, CASAS_DO_KG_MS);
  });

  it('sem pesagem usa o peso de referência da categoria (boi de terminação 1,15 UA × 450 = 517,5 kg) e sai "≈ estimado"', () => {
    const resultado = balanco({ lotes: [lote({ cabecas: 10 })] });
    expect(resultado.aguas.demandaEmKgMs).toBeCloseTo(10 * 517.5 * 0.025 * 150, CASAS_DO_KG_MS);
    expect(resultado.aguas.origem).toBe('estimado');
    expect(resultado.seca.origem).toBe('estimado');
  });

  it('sem pesagem, a categoria muda o peso de referência: garrote 0,7 UA × 450 = 315 kg', () => {
    const resultado = balanco({ lotes: [lote({ cabecas: 10, categoria: 'garrote' })] });
    expect(resultado.seca.demandaEmKgMs).toBeCloseTo(10 * 315 * 0.025 * 215, CASAS_DO_KG_MS);
  });

  it('um lote estimado entre lotes pesados deixa o saldo e a silagem da época "≈ estimado"', () => {
    const resultado = balanco({ lotes: [BOIS_DO_BF_04, lote({ cabecas: 5, quilos: 400, origem: 'estimado' })] });
    expect(resultado.aguas.origem).toBe('estimado');
    expect(resultado.aguas.silagem).not.toBeNull();
  });

  it('lote estimado que saiu antes da seca não deixa a seca estimada', () => {
    const resultado = balanco({ lotes: [lote({ cabecas: 20, quilos: 450, curva: BOI, origem: 'estimado' })] });
    expect(resultado.aguas.origem).toBe('estimado');
    expect(resultado.seca.origem).toBe('pesagem');
  });

  it('lote que entra no planejamento em junho só conta de junho a dezembro', () => {
    const resultado = balanco({ lotes: [lote({ cabecas: 10, quilos: 400, mesInicial: mesDoAnoDeTeste(6) })] });
    expect(resultado.aguas.demandaEmKgMs).toBeCloseTo(10 * 400 * 0.025 * 30 * 2, CASAS_DO_KG_MS);
    expect(resultado.seca.demandaEmKgMs).toBeCloseTo(10 * 400 * 0.025 * (215 / 7) * 5, CASAS_DO_KG_MS);
  });

  it('lote com 0 cabeças não muda a demanda', () => {
    const resultado = balanco({ lotes: [lote({ cabecas: 0, quilos: 450 })] });
    expect(resultado.aguas.demandaEmKgMs).toBe(0);
  });
});

const QUILOS_DO_BOI_NOS_MESES_DAS_AGUAS = 450 + 476.4 + 506.1;
const MESES_DAS_AGUAS = 5;

function pastosNaLotacao(): ReadonlyArray<PastoNaLotacao> {
  return PASTOS_DA_FAZENDA_EXEMPLO.map((pasto) => ({ ...pasto, gado: [], vedacoes: [] }));
}

function cabeAnoSuporte(epoca: Epoca, cabecas: number, quilosMedios: number): boolean {
  const pastos = pastosNaLotacao().map((pasto, indice) =>
    indice === 0
      ? { ...pasto, gado: [{ cabecas: cabecasDeTeste(cabecas), pesoMedio: pesoMedioDeTeste(quilosMedios, 'pesagem') }] }
      : pasto,
  );
  const lotacao = cargaSuporteDaFazenda(pastos, {
    epoca,
    dia: diaDeTeste('2027-06-15'),
    faixas: FAIXAS_DE_LOTACAO_DA_PLANILHA,
  });
  if (!lotacao.ok) {
    throw new ErroInterno('lotação da fazenda exemplo deveria existir');
  }
  return lotacao.valor.classificacao.situacao === 'dentro_do_suporte';
}

const CABECAS_EM_VOLTA_DO_SUPORTE = Array.from({ length: 60 }, (_, indice) => 300 + indice * 7);

describe('D-911 · D-917 · spec 0006 F-02 · balanço e lotação concordam', () => {
  const pastos = PASTOS_DA_FAZENDA_EXEMPLO.map((pasto) => ({ ...pasto, vedacoes: [] }));

  it.each(CABECAS_EM_VOLTA_DO_SUPORTE)(
    'lote sem curva de %s cabeças de 450 kg: saldo ≥ 0 exatamente quando a carga cabe no suporte, nas duas épocas',
    (cabecas) => {
      const resultado = balanco({ pastos, lotes: [lote({ cabecas, quilos: 450 })] });
      expect(resultado.aguas.saldoEmKgMs >= 0).toBe(cabeAnoSuporte('aguas', cabecas, 450));
      expect(resultado.seca.saldoEmKgMs >= 0).toBe(cabeAnoSuporte('seca', cabecas, 450));
    },
  );

  it.each(CABECAS_EM_VOLTA_DO_SUPORTE.map((cabecas) => cabecas * 2))(
    'lote do Boi de %s cabeças: saldo das águas ≥ 0 exatamente quando a carga média das águas cabe no suporte',
    (cabecas) => {
      const resultado = balanco({ pastos, lotes: [lote({ cabecas, quilos: 450, curva: BOI })] });
      const quilosMedios = QUILOS_DO_BOI_NOS_MESES_DAS_AGUAS / MESES_DAS_AGUAS;
      expect(resultado.aguas.saldoEmKgMs >= 0).toBe(cabeAnoSuporte('aguas', cabecas, quilosMedios));
    },
  );

  it('o intervalo testado passa pelos dois lados do suporte nas águas e na seca', () => {
    const lados = (epoca: Epoca) =>
      new Set(CABECAS_EM_VOLTA_DO_SUPORTE.map((cabecas) => cabeAnoSuporte(epoca, cabecas, 450)));
    expect(lados('aguas')).toEqual(new Set([true, false]));
    expect(lados('seca')).toEqual(new Set([true, false]));
  });
});

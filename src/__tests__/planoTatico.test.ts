/**
 * Issue #135: regras de cálculo do Plano tático (Saída para abate, Cronograma de
 * abates, pico e alerta de capacidade, peso e @ previstas). Só a interface pública.
 */
import { describe, it, expect } from 'vitest';
import {
  arrobasPorCabeca,
  arrobasTotais,
  cabecasEfetivas,
  cronogramaMensal,
  dataDeSaida,
  dataEfetivaDeEntrada,
  deslocarMes,
  entradaContaNoPlano,
  mesDe,
  pesoDeSaidaPrevisto,
  somarDias,
} from '@/features/plano-tatico/lib/planoTatico';
import type { EntradaPlanejada, SistemaTerminacao } from '@/features/plano-tatico/types';

let seq = 0;
const entrada = (extra: Partial<EntradaPlanejada>): EntradaPlanejada => ({
  id: `e${++seq}`,
  farm_id: 'f1',
  sistema_id: 'conf',
  retiro_id: null,
  data_entrada: '2027-01-05',
  cabecas: 1000,
  dias: 100,
  categoria: null,
  sexo: null,
  peso_entrada_kg: null,
  gmd_kg: null,
  observacao: null,
  situacao: 'planejada',
  data_entrada_real: null,
  cabecas_reais: null,
  ...extra,
});

const sistema = (id: string, capacidade: number | null = null): SistemaTerminacao => ({
  id,
  farm_id: 'f1',
  nome: id,
  dias_padrao: null,
  capacidade,
  ativo: true,
});

const SISTEMAS = [sistema('conf', 1500), sistema('semi'), sistema('seq', 500)];

describe('datas', () => {
  it('soma dias com virada de mês, de ano e ano bissexto', () => {
    expect(somarDias('2027-01-05', 100)).toBe('2027-04-15');
    expect(somarDias('2027-01-31', 1)).toBe('2027-02-01');
    expect(somarDias('2027-12-20', 15)).toBe('2028-01-04');
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(somarDias('2027-02-28', 1)).toBe('2027-03-01');
    expect(somarDias('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('desloca meses e extrai o mês de um dia', () => {
    expect(deslocarMes('2027-11', 2)).toBe('2028-01');
    expect(deslocarMes('2027-01', -1)).toBe('2026-12');
    expect(deslocarMes('2027-05', 0)).toBe('2027-05');
    expect(mesDe('2027-04-15')).toBe('2027-04');
  });
});

describe('Saída para abate', () => {
  it('é a entrada (dia zero) mais os dias de terminação', () => {
    expect(dataDeSaida(entrada({ data_entrada: '2027-01-05', dias: 100 }))).toBe('2027-04-15');
    expect(dataDeSaida(entrada({ data_entrada: '2027-10-01', dias: 120 }))).toBe('2028-01-29');
    expect(dataDeSaida(entrada({ data_entrada: '2028-01-30', dias: 30 }))).toBe('2028-02-29');
  });

  it('entrada realizada usa data e cabeças reais', () => {
    const e = entrada({
      situacao: 'realizada',
      data_entrada: '2027-01-05',
      cabecas: 1000,
      data_entrada_real: '2027-02-10',
      cabecas_reais: 950,
    });
    expect(dataEfetivaDeEntrada(e)).toBe('2027-02-10');
    expect(cabecasEfetivas(e)).toBe(950);
    expect(dataDeSaida(e)).toBe('2027-05-21');

    const [jan, fev] = cronogramaMensal({ entradas: [e], sistemas: SISTEMAS, inicio: '2027-01', meses: 5 });
    expect(jan.entram).toBe(0);
    expect(jan.emTerminacao).toBe(0);
    expect(fev.entram).toBe(950);
    expect(fev.emTerminacao).toBe(950);
  });

  it('planejada ignora números reais', () => {
    const e = entrada({ data_entrada_real: '2027-02-10', cabecas_reais: 950 });
    expect(dataEfetivaDeEntrada(e)).toBe('2027-01-05');
    expect(cabecasEfetivas(e)).toBe(1000);
  });
});

describe('peso e @ previstas', () => {
  it('peso de saída = entrada + GMD × dias; @ = peso ÷ 30, por cabeça e no total', () => {
    const e = entrada({ peso_entrada_kg: 350, gmd_kg: 1.5, dias: 100, cabecas: 1000 });
    expect(pesoDeSaidaPrevisto(e)).toBe(500);
    expect(arrobasPorCabeca(e)).toBeCloseTo(16.67, 2);
    expect(arrobasTotais(e)).toBeCloseTo(16666.67, 2);
  });

  it('total de @ usa as cabeças reais da realizada', () => {
    const e = entrada({
      peso_entrada_kg: 350,
      gmd_kg: 1.5,
      situacao: 'realizada',
      data_entrada_real: '2027-01-05',
      cabecas_reais: 900,
    });
    expect(arrobasTotais(e)).toBeCloseTo(15000, 6);
  });

  it('sem peso ou sem GMD não há previsão', () => {
    expect(pesoDeSaidaPrevisto(entrada({ peso_entrada_kg: 350 }))).toBeNull();
    expect(arrobasPorCabeca(entrada({ gmd_kg: 1.5 }))).toBeNull();
    expect(arrobasTotais(entrada({}))).toBeNull();
  });
});

describe('cancelada', () => {
  it('fica fora de todas as contas', () => {
    const e = entrada({ situacao: 'cancelada' });
    expect(entradaContaNoPlano(e)).toBe(false);
    expect(entradaContaNoPlano({ situacao: 'planejada' })).toBe(true);
    expect(entradaContaNoPlano({ situacao: 'realizada' })).toBe(true);

    const cron = cronogramaMensal({ entradas: [e], sistemas: SISTEMAS, inicio: '2027-01', meses: 6 });
    for (const m of cron) {
      expect(m).toMatchObject({ entram: 0, saem: 0, emTerminacao: 0, acimaDaCapacidade: false });
      expect(m.porSistema).toEqual({});
    }
  });
});

describe('Cronograma de abates', () => {
  it('um mês por item a partir do início, com virada de ano', () => {
    const cron = cronogramaMensal({ entradas: [], sistemas: SISTEMAS, inicio: '2027-11', meses: 4 });
    expect(cron.map((m) => m.mes)).toEqual(['2027-11', '2027-12', '2028-01', '2028-02']);
    expect(cronogramaMensal({ entradas: [], sistemas: SISTEMAS, inicio: '2027-01', meses: 0 })).toEqual([]);
  });

  it('entram, saem e em terminação ao longo de vários meses', () => {
    const cron = cronogramaMensal({
      entradas: [entrada({ data_entrada: '2027-01-05', dias: 100, cabecas: 1000 })],
      sistemas: SISTEMAS,
      inicio: '2027-01',
      meses: 5,
    });
    const resumo = cron.map(({ mes, entram, saem, emTerminacao }) => ({ mes, entram, saem, emTerminacao }));
    expect(resumo).toEqual([
      { mes: '2027-01', entram: 1000, saem: 0, emTerminacao: 1000 },
      { mes: '2027-02', entram: 0, saem: 0, emTerminacao: 1000 },
      { mes: '2027-03', entram: 0, saem: 0, emTerminacao: 1000 },
      { mes: '2027-04', entram: 0, saem: 1000, emTerminacao: 0 },
      { mes: '2027-05', entram: 0, saem: 0, emTerminacao: 0 },
    ]);
    expect(cron[3].porSistema.conf).toMatchObject({ saem: 1000, emTerminacao: 0, pico: 1000 });
    expect(cron[4].porSistema).toEqual({});
  });

  it('no dia da saída a cabeça já saiu', () => {
    const [jan, fev] = cronogramaMensal({
      entradas: [entrada({ data_entrada: '2027-01-01', dias: 30, cabecas: 10 })],
      sistemas: SISTEMAS,
      inicio: '2027-01',
      meses: 2,
    });
    // Saída em 2027-01-31: no último dia de janeiro já saiu.
    expect(jan).toMatchObject({ entram: 10, saem: 10, emTerminacao: 0 });
    expect(jan.porSistema.conf.pico).toBe(10);
    expect(fev.porSistema).toEqual({});
  });

  it('pico maior que o fim do mês quando entra e sai no meio do mês', () => {
    const [mar] = cronogramaMensal({
      entradas: [
        entrada({ sistema_id: 'seq', data_entrada: '2027-03-01', dias: 10, cabecas: 400 }),
        entrada({ sistema_id: 'seq', data_entrada: '2027-03-05', dias: 20, cabecas: 300 }),
      ],
      sistemas: SISTEMAS,
      inicio: '2027-03',
      meses: 1,
    });
    expect(mar).toMatchObject({ entram: 700, saem: 700, emTerminacao: 0 });
    expect(mar.porSistema.seq).toMatchObject({ pico: 700, emTerminacao: 0, capacidade: 500 });
  });

  it('alerta de capacidade pelo pico, mesmo com o fim do mês abaixo', () => {
    const [mar, abr] = cronogramaMensal({
      entradas: [
        entrada({ sistema_id: 'seq', data_entrada: '2027-03-01', dias: 10, cabecas: 400 }),
        entrada({ sistema_id: 'seq', data_entrada: '2027-03-05', dias: 40, cabecas: 300 }),
      ],
      sistemas: SISTEMAS,
      inicio: '2027-03',
      meses: 2,
    });
    expect(mar.porSistema.seq.emTerminacao).toBe(300);
    expect(mar.porSistema.seq.acimaDaCapacidade).toBe(true);
    expect(mar.acimaDaCapacidade).toBe(true);
    expect(abr.porSistema.seq).toMatchObject({ pico: 300, acimaDaCapacidade: false });
    expect(abr.acimaDaCapacidade).toBe(false);
  });

  it('pico igual à capacidade não alerta', () => {
    const [mar] = cronogramaMensal({
      entradas: [entrada({ sistema_id: 'seq', data_entrada: '2027-03-01', cabecas: 500 })],
      sistemas: SISTEMAS,
      inicio: '2027-03',
      meses: 1,
    });
    expect(mar.porSistema.seq).toMatchObject({ pico: 500, acimaDaCapacidade: false });
  });

  it('sistema sem capacidade nunca alerta', () => {
    const [jan] = cronogramaMensal({
      entradas: [entrada({ sistema_id: 'semi', cabecas: 100_000 })],
      sistemas: SISTEMAS,
      inicio: '2027-01',
      meses: 1,
    });
    expect(jan.porSistema.semi).toMatchObject({ capacidade: null, pico: 100_000, acimaDaCapacidade: false });
    expect(jan.acimaDaCapacidade).toBe(false);
  });

  it('abre o mês por sistema e o total é a soma dos sistemas', () => {
    const [jan] = cronogramaMensal({
      entradas: [
        entrada({ sistema_id: 'conf', cabecas: 1000 }),
        entrada({ sistema_id: 'semi', cabecas: 200 }),
      ],
      sistemas: SISTEMAS,
      inicio: '2027-01',
      meses: 1,
    });
    expect(Object.keys(jan.porSistema).sort()).toEqual(['conf', 'semi']);
    expect(jan.entram).toBe(1200);
    expect(jan.emTerminacao).toBe(1200);
  });

  it('filtro por sistema restringe todas as contas', () => {
    const entradas = [
      entrada({ sistema_id: 'conf', cabecas: 1000 }),
      entrada({ sistema_id: 'seq', cabecas: 600 }),
    ];
    const [jan] = cronogramaMensal({ entradas, sistemas: SISTEMAS, inicio: '2027-01', meses: 1, sistemaId: 'conf' });
    expect(Object.keys(jan.porSistema)).toEqual(['conf']);
    expect(jan).toMatchObject({ entram: 1000, emTerminacao: 1000, acimaDaCapacidade: false });

    const [janSeq] = cronogramaMensal({ entradas, sistemas: SISTEMAS, inicio: '2027-01', meses: 1, sistemaId: 'seq' });
    expect(Object.keys(janSeq.porSistema)).toEqual(['seq']);
    expect(janSeq).toMatchObject({ entram: 600, emTerminacao: 600, acimaDaCapacidade: true });
  });

  it('entrada iniciada antes do período conta em terminação e no pico', () => {
    const cron = cronogramaMensal({
      entradas: [entrada({ data_entrada: '2026-11-01', dias: 120, cabecas: 800 })],
      sistemas: SISTEMAS,
      inicio: '2027-01',
      meses: 3,
    });
    // Saída em 2027-03-01.
    expect(cron[0]).toMatchObject({ entram: 0, saem: 0, emTerminacao: 800 });
    expect(cron[0].porSistema.conf.pico).toBe(800);
    expect(cron[1]).toMatchObject({ entram: 0, saem: 0, emTerminacao: 800 });
    expect(cron[2]).toMatchObject({ entram: 0, saem: 800, emTerminacao: 0 });
  });

  it('saída antes do período não aparece', () => {
    const cron = cronogramaMensal({
      entradas: [entrada({ data_entrada: '2026-06-01', dias: 100, cabecas: 800 })],
      sistemas: SISTEMAS,
      inicio: '2027-01',
      meses: 2,
    });
    for (const m of cron) expect(m.porSistema).toEqual({});
  });
});

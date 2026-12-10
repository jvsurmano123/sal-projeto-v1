import { describe, expect, it } from 'vitest';
import { criarDias } from '../compartilhado/dias.ts';
import { criarFaixasDeLotacao } from './faixasDeLotacao.ts';
import { marcar } from '../compartilhado/marca.ts';
import { criarMesDoAno } from '../compartilhado/mesDoAno.ts';
import { calendarioDasEpocas } from '../planejamento/calendarioDasEpocas.ts';
import { hectaresDeTeste, suporteNasEpocasDeTeste } from '../testes/index.ts';
import { cargaSuporteMensal } from './cargaSuporteMensal.ts';

function calendario() {
  const mes = criarMesDoAno(11);
  const dias = criarDias(150);
  if (!mes.ok || !dias.ok) throw new Error('calendário de teste inválido');
  const resultado = calendarioDasEpocas({ ano: 2027, mesDeInicioDasAguas: mes.valor, diasDeSafra: dias.valor });
  if (!resultado.ok) throw new Error('calendário de teste inválido');
  return resultado.valor;
}

function faixas() {
  const resultado = criarFaixasDeLotacao({ limiteDoVerde: 1, limiteDoAmarelo: 1.1 });
  if (!resultado.ok) throw new Error('faixas de teste inválidas');
  return resultado.valor;
}

const SUPORTE = suporteNasEpocasDeTeste({ nasAguas: 1000, naSeca: 500, mediaDoAno: 700 });

describe('D-310 · D-911 · a carga suporte é mensal e muda quando o rebanho muda no mês', () => {
  it('o suporte de cada mês vem da época que o contém, e não de uma média do ano', () => {
    const meses = cargaSuporteMensal({
      suporte: SUPORTE,
      calendario: calendario(),
      areaEfetiva: hectaresDeTeste(10),
      pesoVivoPorMes: Array.from({ length: 12 }, () => 1000),
      faixas: faixas(),
    });

    expect(meses.map((mes) => mes.epoca)).toEqual([
      'aguas',
      'aguas',
      'aguas',
      'seca',
      'seca',
      'seca',
      'seca',
      'seca',
      'seca',
      'seca',
      'aguas',
      'aguas',
    ]);
    expect(meses[0]?.suporteKgPvHa).toBe(1000);
    expect(meses[3]?.suporteKgPvHa).toBe(500);
  });

  it('a lotação × suporte muda no mês em que o rebanho muda', () => {
    const pesoVivo = [5000, 5000, 5000, 5000, 5000, 5000, 11000, 5000, 5000, 5000, 5000, 5000];
    const meses = cargaSuporteMensal({
      suporte: SUPORTE,
      calendario: calendario(),
      areaEfetiva: hectaresDeTeste(10),
      pesoVivoPorMes: pesoVivo,
      faixas: faixas(),
    });

    expect(meses[0]?.cargaKgPvHa).toBe(500);
    expect(meses[0]?.classificacao.faixa).toBe('verde');
    expect(meses[6]?.cargaKgPvHa).toBe(1100);
    expect(meses[6]?.classificacao.faixa).toBe('vermelho');
    expect(meses[7]?.classificacao.faixa).toBe('verde');
  });

  it('mês sem peso vivo sai com carga zero e dentro do suporte, nunca com número inventado', () => {
    const meses = cargaSuporteMensal({
      suporte: SUPORTE,
      calendario: calendario(),
      areaEfetiva: hectaresDeTeste(10),
      pesoVivoPorMes: Array.from({ length: 12 }, () => null),
      faixas: faixas(),
    });

    expect(meses.every((mes) => mes.cargaKgPvHa === 0)).toBe(true);
    expect(meses.every((mes) => mes.classificacao.faixa === 'verde')).toBe(true);
  });

  it('pasto sem área efetiva não tem carga por hectare: fica acima do suporte', () => {
    const meses = cargaSuporteMensal({
      suporte: SUPORTE,
      calendario: calendario(),
      areaEfetiva: marcar<number, 'Hectares'>(0),
      pesoVivoPorMes: [5000],
      faixas: faixas(),
    });
    expect(meses[0]?.cargaKgPvHa).toBeNull();
    expect(meses[0]?.classificacao.faixa).toBe('vermelho');
  });
});

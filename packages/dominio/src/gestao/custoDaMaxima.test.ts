import { describe, expect, it } from 'vitest';
import {
  conferirDefinicaoDaCapacidadeECustoHora,
  custoDaMaximaNoMes,
  horasDoTempoPadrao,
  margemDaMaxima,
  percentualDaMargemDaMaxima,
  tempoPadraoPorTipoDeEntrega,
} from './custoDaMaxima.ts';

const TEMPOS_DO_PADRAO = [
  { rotulo: 'PAN (plano anual de nutrição)', horas: '4 h' },
  { rotulo: 'Relatório de visita', horas: '1,5 h' },
  { rotulo: 'Planejamento alimentar', horas: '3 h' },
  { rotulo: 'Fechamento mensal', horas: '2 h' },
];

describe('D-639 · tempo-padrão de escritório por tipo de entrega', () => {
  it('lê as horas escritas no padrão, com vírgula decimal', () => {
    expect(horasDoTempoPadrao('4 h')).toBe(4);
    expect(horasDoTempoPadrao('1,5 h')).toBe(1.5);
    expect(horasDoTempoPadrao('sem número')).toBeNull();
  });

  it('liga cada tipo de entrega ao seu tempo-padrão', () => {
    const porTipo = tempoPadraoPorTipoDeEntrega(TEMPOS_DO_PADRAO);
    expect(porTipo.get('pan')).toBe(4);
    expect(porTipo.get('relatorio_visita')).toBe(1.5);
    expect(porTipo.get('planejamento_alimentar')).toBe(3);
    expect(porTipo.get('fechamento_consumo')).toBe(2);
  });

  it('tipo sem tempo no padrão fica fora do mapa', () => {
    expect(tempoPadraoPorTipoDeEntrega(TEMPOS_DO_PADRAO).has('tratos')).toBe(false);
    expect(tempoPadraoPorTipoDeEntrega([]).size).toBe(0);
  });
});

describe('D-640, D-981 e D-1030 · custo e margem da Máxima', () => {
  it('custo = custo das horas de cada consultor (horas × custo-hora) + despesas absorvidas', () => {
    const custo = custoDaMaximaNoMes({
      parcelas: [
        { horas: 10, custoDasHoras: 800 },
        { horas: 2.5, custoDasHoras: 250 },
      ],
      despesasAbsorvidas: 150,
    });
    expect(custo).toBe(1200);
  });

  it('sem custo-hora vigente de quem trabalhou, o custo fica sem base e não vira zero', () => {
    expect(custoDaMaximaNoMes({ parcelas: [{ horas: 3, custoDasHoras: null }], despesasAbsorvidas: 0 })).toBeNull();
  });

  it('quem não trabalhou no cliente não exige custo-hora', () => {
    expect(custoDaMaximaNoMes({ parcelas: [{ horas: 0, custoDasHoras: null }], despesasAbsorvidas: 40 })).toBe(40);
  });

  it('sem leitura das despesas, o custo fica sem base', () => {
    expect(custoDaMaximaNoMes({ parcelas: [], despesasAbsorvidas: null })).toBeNull();
  });

  it('margem = mensalidade − custo, e sem base quando falta um dos dois', () => {
    expect(margemDaMaxima(1000, 750)).toBe(250);
    expect(percentualDaMargemDaMaxima(1000, 750)).toBe(25);
    expect(margemDaMaxima(null, 750)).toBeNull();
    expect(margemDaMaxima(1000, null)).toBeNull();
  });
});

describe('D-638 e D-1030 · quem define capacidade-alvo e custo-hora', () => {
  it('gestor e diretoria definem a capacidade-alvo; consultor não', () => {
    expect(conferirDefinicaoDaCapacidadeECustoHora(['gestor'], { tipo: 'capacidade', valor: 140 }).ok).toBe(true);
    expect(conferirDefinicaoDaCapacidadeECustoHora(['diretoria'], { tipo: 'capacidade', valor: 140 }).ok).toBe(true);
    expect(conferirDefinicaoDaCapacidadeECustoHora(['consultor'], { tipo: 'capacidade', valor: 140 })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe' },
    });
  });

  it('só a diretoria define o custo-hora', () => {
    expect(conferirDefinicaoDaCapacidadeECustoHora(['diretoria'], { tipo: 'custo_hora', valor: 90 }).ok).toBe(true);
    expect(conferirDefinicaoDaCapacidadeECustoHora(['gestor'], { tipo: 'custo_hora', valor: 90 }).ok).toBe(false);
    expect(conferirDefinicaoDaCapacidadeECustoHora(['diretoria_tecnica'], { tipo: 'custo_hora', valor: 90 })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe' },
    });
  });

  it('recusa valor zero ou acima do limite', () => {
    expect(conferirDefinicaoDaCapacidadeECustoHora(['gestor'], { tipo: 'capacidade', valor: 0 })).toEqual({
      ok: false,
      erro: { codigo: 'valor_fora_do_limite', campo: 'valor' },
    });
    expect(conferirDefinicaoDaCapacidadeECustoHora(['gestor'], { tipo: 'capacidade', valor: 401 }).ok).toBe(false);
  });
});

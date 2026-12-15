import { describe, expect, it } from 'vitest';
import { diaDeTeste, instanteDeTeste } from '../testes/index.ts';
import {
  aplicarAjustesDosPrazos,
  condicoesDeAlertaComOPadrao,
  prazosDasEntregasDoPadrao,
  reconciliarAlertasDaFazenda,
  type EntregasParaAlerta,
  type PrazosDasEntregas,
} from './index.ts';

const PRAZOS: PrazosDasEntregas = { relatorioDias: 7, fechamentoDia: 10, panDia: 15 };

function entregas(parcial: Partial<EntregasParaAlerta> = {}): EntregasParaAlerta {
  return {
    prazos: PRAZOS,
    inicioDoContrato: diaDeTeste('2026-01-01'),
    visitasConcluidas: [],
    mesesFechados: ['2026-09', '2026-10', '2026-11'],
    anosComPanEntregue: [2026, 2027],
    ...parcial,
  };
}

function alertas(hoje: string, parcial: Partial<EntregasParaAlerta> = {}) {
  return condicoesDeAlertaComOPadrao({
    ativa: true,
    ultimoLancamentoEm: null,
    acoes: [],
    hoje: diaDeTeste(hoje),
    agora: instanteDeTeste(`${hoje}T12:00:00Z`),
    entregas: entregas(parcial),
  });
}

const VISITA = { visitaId: 'visita-1', dia: diaDeTeste('2026-12-01'), relatorioEntregue: false };

describe('D-1040 · D-191 · relatório da visita atrasado', () => {
  it('a visita concluída há mais dias que o prazo, sem relatório entregue, abre o alerta da visita', () => {
    expect(alertas('2026-12-09', { visitasConcluidas: [VISITA] })).toEqual([
      {
        tipo: 'relatorio_atrasado',
        origemId: 'visita-1',
        gravidade: 'atencao',
        titulo: 'Relatório da visita atrasado',
        detalhe: 'Visita concluída em 01/12/2026; o relatório vencia em 08/12/2026, 7 dias depois da visita',
      },
    ]);
  });

  it('no dia do vencimento ainda não está atrasado', () => {
    expect(alertas('2026-12-08', { visitasConcluidas: [VISITA] })).toEqual([]);
  });

  it('com o relatório entregue o alerta some, e a reconciliação fecha o que estava aberto', () => {
    const entregue = alertas('2026-12-09', { visitasConcluidas: [{ ...VISITA, relatorioEntregue: true }] });
    expect(entregue).toEqual([]);
    expect(
      reconciliarAlertasDaFazenda({
        existentes: [{ id: 'alerta-1', tipo: 'relatorio_atrasado', origemId: 'visita-1' }],
        esperados: entregue,
      }),
    ).toEqual({ abrir: [], fechar: ['alerta-1'] });
  });

  it('D-193 · o ajuste do prazo por cliente muda o resultado', () => {
    const prazos = aplicarAjustesDosPrazos(PRAZOS, { 'entrega.relatorio_dias': 10 });
    expect(alertas('2026-12-09', { prazos, visitasConcluidas: [VISITA] })).toEqual([]);
    expect(alertas('2026-12-12', { prazos, visitasConcluidas: [VISITA] }).map((alerta) => alerta.detalhe)).toEqual([
      'Visita concluída em 01/12/2026; o relatório vencia em 11/12/2026, 10 dias depois da visita',
    ]);
  });

  it('sem prazo no padrão a regra não roda', () => {
    expect(alertas('2026-12-31', { prazos: null, visitasConcluidas: [VISITA] })).toEqual([]);
  });
});

describe('D-1040 · D-317 · fechamento do mês atrasado', () => {
  it('passado o dia 10 sem o fechamento do mês anterior, abre um alerta daquele mês', () => {
    expect(alertas('2026-12-11', { mesesFechados: ['2026-09', '2026-10'] })).toEqual([
      {
        tipo: 'fechamento_atrasado',
        origemId: '00000000-0000-4000-8000-202611000000',
        gravidade: 'atencao',
        titulo: 'Fechamento de novembro de 2026 atrasado',
        detalhe: 'O fechamento de novembro de 2026 vencia no dia 10 do mês seguinte e ainda não foi publicado',
      },
    ]);
  });

  it('cada mês tem o seu alerta: tratar um não silencia o atraso do outro', () => {
    const esperados = alertas('2026-12-11', { mesesFechados: [] });
    expect(esperados.map((alerta) => alerta.origemId)).toEqual([
      '00000000-0000-4000-8000-202609000000',
      '00000000-0000-4000-8000-202610000000',
      '00000000-0000-4000-8000-202611000000',
    ]);
    expect(
      reconciliarAlertasDaFazenda({
        existentes: [{ id: 'tratado', tipo: 'fechamento_atrasado', origemId: '00000000-0000-4000-8000-202609000000' }],
        esperados,
      }).abrir.map((alerta) => alerta.titulo),
    ).toEqual(['Fechamento de outubro de 2026 atrasado', 'Fechamento de novembro de 2026 atrasado']);
  });

  it('até o dia 10 o mês anterior ainda está no prazo, e mês antes do contrato não conta', () => {
    expect(alertas('2026-12-10', { mesesFechados: [] }).map((alerta) => alerta.titulo)).toEqual([
      'Fechamento de setembro de 2026 atrasado',
      'Fechamento de outubro de 2026 atrasado',
    ]);
    expect(alertas('2026-12-11', { mesesFechados: [], inicioDoContrato: diaDeTeste('2026-11-01') })).toHaveLength(1);
    expect(alertas('2026-12-11', { mesesFechados: [], inicioDoContrato: null })).toEqual([]);
  });

  it('D-193 · o ajuste do dia do fechamento por cliente muda o resultado', () => {
    const prazos = aplicarAjustesDosPrazos(PRAZOS, { 'entrega.fechamento_dia': 15 });
    expect(alertas('2026-12-11', { prazos, mesesFechados: ['2026-09', '2026-10'] })).toEqual([]);
  });
});

describe('D-1040 · PAN do ano atrasado', () => {
  it('passado 15 de janeiro sem o PAN do ano entregue, abre o alerta', () => {
    expect(
      alertas('2027-01-16', { anosComPanEntregue: [2026], mesesFechados: ['2026-10', '2026-11', '2026-12'] }),
    ).toEqual([
      {
        tipo: 'pan_atrasado',
        origemId: '00000000-0000-4000-8000-202700000000',
        gravidade: 'atencao',
        titulo: 'PAN 2027 atrasado',
        detalhe: 'O PAN de 2027 vencia em 15/01/2027 e ainda não foi entregue',
      },
    ]);
  });

  it('até o dia 15, com o PAN entregue ou com o contrato começado depois do prazo, não abre', () => {
    const fechados = ['2026-10', '2026-11', '2026-12'];
    expect(alertas('2027-01-15', { anosComPanEntregue: [], mesesFechados: fechados })).toEqual([]);
    expect(alertas('2027-01-16', { mesesFechados: fechados })).toEqual([]);
    expect(
      alertas('2027-03-01', {
        anosComPanEntregue: [],
        inicioDoContrato: diaDeTeste('2027-02-01'),
        mesesFechados: ['2027-02'],
      }),
    ).toEqual([]);
  });
});

describe('D-1040 · prazos das entregas lidos do padrão de alertas', () => {
  it('lê os três prazos do padrão e devolve nada quando falta um deles', () => {
    const itens = [
      { id: 'entrega-relatorio-da-visita', limite: '7 dias depois da visita concluída' },
      { id: 'entrega-fechamento', limite: 'até o dia 10 do mês seguinte' },
      { id: 'entrega-pan', limite: 'até o dia 15 de janeiro do ano' },
    ];
    expect(prazosDasEntregasDoPadrao({ tipo: 'alertas', itens })).toEqual(PRAZOS);
    expect(prazosDasEntregasDoPadrao({ tipo: 'alertas', itens: itens.slice(1) })).toBeNull();
    expect(prazosDasEntregasDoPadrao({ tipo: 'saude', itens })).toBeNull();
  });

  it('aplica só ajustes válidos', () => {
    expect(
      aplicarAjustesDosPrazos(PRAZOS, {
        'entrega.relatorio_dias': 0,
        'entrega.fechamento_dia': 31,
        'entrega.pan_dia': 20,
      }),
    ).toEqual({ relatorioDias: 7, fechamentoDia: 10, panDia: 20 });
    expect(aplicarAjustesDosPrazos(null, { 'entrega.relatorio_dias': 3 })).toBeNull();
  });
});

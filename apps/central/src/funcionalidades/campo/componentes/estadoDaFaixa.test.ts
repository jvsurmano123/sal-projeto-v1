import type { ItemDaFila } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { estadoDaFaixa, type EntradaDaFaixa } from './estadoDaFaixa.ts';

const AGORA = Date.parse('2026-12-03T12:00:00.000Z');

function item(situacao: ItemDaFila['situacao'], registradoEm = '2026-12-03T11:00:00.000Z', autorId = 'eu'): ItemDaFila {
  return {
    situacao,
    autorId,
    fazendaId: 'f',
    ordem: 1,
    hoje: '2026-12-03',
    decisao: 'pode',
    erro: null,
    enviadoEm: null,
    lancamento: {
      id: registradoEm,
      fazendaId: 'f',
      diaFato: '2026-12-03',
      registradoEm,
      payloadVersao: 3,
      regraVersao: '1',
      versoesConhecidas: {},
      tipo: 'acao_comentada',
      payload: { acaoId: 'a', texto: 't' },
    },
  };
}

function entrada(fila: ReadonlyArray<ItemDaFila>, extra: Partial<EntradaDaFaixa> = {}): EntradaDaFaixa {
  return { fila, autorId: 'eu', online: true, enviando: false, ultimoEnvioEm: null, agora: AGORA, ...extra };
}

describe('T-501 · faixa de sincronização', () => {
  it('sem nada na fila diz que está tudo enviado', () => {
    expect(estadoDaFaixa(entrada([item('aceito')])).tipo).toBe('tudo_enviado');
  });

  it('E1.2 · falha do pacote sem pendências não vira tudo enviado', () => {
    expect(estadoDaFaixa(entrada([item('aceito')], { envioFalhou: true }))).toEqual({
      tipo: 'envio_falhou',
      pendentes: 0,
    });
  });

  it('D-733 · offline não é erro: mostra quantos estão no aparelho', () => {
    expect(estadoDaFaixa(entrada([item('aguardando_envio')], { online: false }))).toEqual({
      tipo: 'sem_sinal',
      pendentes: 1,
    });
  });

  it('D-733 · sem sinal e sem nada na fila avisa que está offline, sem dizer que tudo foi enviado', () => {
    expect(estadoDaFaixa(entrada([item('aceito')], { online: false }))).toEqual({ tipo: 'sem_sinal', pendentes: 0 });
  });

  it('com sinal e envio que falhou mostra erro de envio, não sem sinal', () => {
    expect(estadoDaFaixa(entrada([item('aguardando_envio')], { envioFalhou: true }))).toEqual({
      tipo: 'envio_falhou',
      pendentes: 1,
    });
  });

  it('enviando quando há sinal e envio em andamento', () => {
    expect(estadoDaFaixa(entrada([item('aguardando_envio')], { enviando: true })).tipo).toBe('enviando');
  });

  it('T-501 · o envio guarda o total do início e conta o que já saiu da fila', () => {
    const restantes = [
      item('aguardando_envio', '2026-12-03T11:00:00.000Z'),
      item('aguardando_envio', '2026-12-03T11:01:00.000Z'),
    ];
    expect(estadoDaFaixa(entrada(restantes, { enviando: true, totalDoEnvio: 12 }))).toEqual({
      tipo: 'enviando',
      pendentes: 2,
      total: 12,
    });
    expect(estadoDaFaixa(entrada(restantes, { enviando: true, totalDoEnvio: 1 }))).toMatchObject({ total: 2 });
  });

  it('D-206 · recusado vira problema e em revisão vira conflito', () => {
    expect(estadoDaFaixa(entrada([item('recusado'), item('em_revisao')])).tipo).toBe('com_problema');
    expect(estadoDaFaixa(entrada([item('em_revisao')])).tipo).toBe('conflito');
  });

  it('D-209 · cinco dias sem enviar mostra o aviso forte, mas deixa lançar', () => {
    const velho = item('aguardando_envio', '2026-11-27T11:00:00.000Z');
    expect(estadoDaFaixa(entrada([velho], { online: false }))).toEqual({ tipo: 'aviso_forte', dias: 6, pendentes: 1 });
  });

  it('não conta o que é de outra pessoa no mesmo aparelho', () => {
    expect(estadoDaFaixa(entrada([item('recusado', undefined, 'outro')])).tipo).toBe('tudo_enviado');
  });
});

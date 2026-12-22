import type { ItemDaFila } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { estadoDaFaixa, filaDeOutrasPessoas, type EntradaDaFaixa } from './estadoDaFaixa.ts';

const AGORA = Date.parse('2026-12-03T12:00:00.000Z');

type Autor = { readonly id: string; readonly nome: string | null };

function item(
  situacao: ItemDaFila['situacao'],
  registradoEm = '2026-12-03T11:00:00.000Z',
  autor: Autor = { id: 'eu', nome: null },
): ItemDaFila {
  return {
    situacao,
    autorId: autor.id,
    autorNome: autor.nome,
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

  it('G5 · com internet, itens próprios parados esperam envio e não viram sem sinal', () => {
    const um = [item('aguardando_envio')];
    expect(estadoDaFaixa(entrada(um))).toEqual({ tipo: 'esperando_envio', pendentes: 1 });
    expect(estadoDaFaixa(entrada([...um, item('aguardando_envio', '2026-12-03T11:01:00.000Z')]))).toEqual({
      tipo: 'esperando_envio',
      pendentes: 2,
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

  it('D-206 · rejeitado por quem aprova também pede ação', () => {
    expect(estadoDaFaixa(entrada([item('rejeitado')]))).toEqual({ tipo: 'com_problema', problemas: 1 });
  });

  it('D-209 · cinco dias sem enviar mostra o aviso forte, mas deixa lançar', () => {
    const velho = item('aguardando_envio', '2026-11-27T11:00:00.000Z');
    expect(estadoDaFaixa(entrada([velho], { online: false }))).toEqual({ tipo: 'aviso_forte', dias: 6, pendentes: 1 });
  });

  it('D-956 · o que é de outra pessoa não entra na conta de quem está logado, mas aparece como aviso', () => {
    const fila = [item('em_revisao', undefined, { id: 'outro', nome: 'Antônio' })];
    expect(estadoDaFaixa(entrada(fila)).tipo).toBe('tudo_enviado');
    expect(filaDeOutrasPessoas(fila, 'eu')).toEqual([
      { autorId: 'outro', nome: 'Antônio', aguardando: 0, travados: 0, emRevisao: 1, itens: fila },
    ]);
  });

  it('D-956 · D-986 · separa a fila por pessoa, com o nome guardado no aparelho', () => {
    const doAntonio = [
      item('aguardando_envio', '2026-12-03T10:00:00.000Z', { id: 'antonio', nome: 'Antônio' }),
      item('aguardando_envio', '2026-12-03T10:01:00.000Z', { id: 'antonio', nome: 'Antônio' }),
      item('em_revisao', '2026-12-03T10:02:00.000Z', { id: 'antonio', nome: 'Antônio' }),
    ];
    const daMaria = [item('recusado', '2026-12-03T10:03:00.000Z', { id: 'maria', nome: null })];
    const fila = [
      ...doAntonio,
      item('aguardando_envio'),
      item('aceito', undefined, { id: 'antonio', nome: 'Antônio' }),
      ...daMaria,
    ];
    expect(filaDeOutrasPessoas(fila, 'eu')).toEqual([
      { autorId: 'antonio', nome: 'Antônio', aguardando: 2, travados: 0, emRevisao: 1, itens: doAntonio },
      { autorId: 'maria', nome: null, aguardando: 0, travados: 0, emRevisao: 0, itens: daMaria },
    ]);
  });
});

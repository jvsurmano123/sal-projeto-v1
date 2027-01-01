import { sucesso } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { AGORA_NO_CAMPO, criarCofreDoCampoEmMemoria, criarRelogioEmMemoria } from '../../testes/index.ts';
import { enviarFila } from './envioDaFila.ts';

const NA_FILA = 90;

describe('SAA-263 · a fila longa vai em poucas partes', () => {
  it('manda até 40 por vez, na ordem, sem perder nem repetir', async () => {
    const cofre = criarCofreDoCampoEmMemoria();
    const ids = Array.from({ length: NA_FILA }, (_, posicao) => `lancamento-${String(posicao)}`);
    for (const id of ids) {
      await cofre.enfileirar({
        fazendaId: I.fazenda,
        autorId: 'eu',
        hoje: HOJE_NO_CAMPO,
        decisao: 'pode',
        situacao: 'aguardando_envio',
        erro: null,
        enviadoEm: null,
        lancamento: lancamentoDeTeste(
          { tipo: 'chuva', payload: { retiroId: I.retiroNorte, leituras: [{ pluviometroId: 'p', milimetros: 5 }] } },
          { id },
        ),
      });
    }
    const partes: string[][] = [];
    const enviado = await enviarFila(
      {
        cofre,
        relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
        servidor: {
          registrar: (_, lancamentos) => {
            partes.push(lancamentos.map(({ id }) => id));
            return Promise.resolve(
              sucesso(lancamentos.map(({ id }) => ({ id, situacao: 'aceito' as const, erro: null }))),
            );
          },
        },
      },
      I.fazenda,
    );
    expect(enviado.ok).toBe(true);
    expect(partes.map(({ length }) => length)).toEqual([40, 40, 10]);
    expect(partes.flat()).toEqual(ids);
    expect((await cofre.lerFila(I.fazenda)).every(({ situacao }) => situacao === 'aceito')).toBe(true);
  });
});

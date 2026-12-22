import type { RespostaDoItem } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { oQueFaltaNoItem, payloadDoItem, rascunhoInicial } from '../rascunhoDoItem.ts';
import { ESPACO, pergunta } from './preparoDeTeste.ts';

const AGORA = Date.parse('2026-12-03T14:00:00Z');
const COM_FOTO = pergunta('cerca', 'Cerca', { medida: null, fotoObrigatoria: 'sim' });
const PROBLEMA = { situacao: 'problema', medidas: [], observacao: '' } as const;

const resposta = (troca: Partial<RespostaDoItem> = {}): RespostaDoItem => ({
  itemId: 'cerca',
  situacao: 'problema',
  medidas: null,
  observacao: null,
  quantidadeDeFotos: null,
  em: '2026-12-03T13:00:00Z',
  recebidoEm: null,
  origem: 'celular',
  ...troca,
});
const gravar = (anterior?: RespostaDoItem, item = COM_FOTO) =>
  payloadDoItem({ visitaId: 'v', item, rascunho: PROBLEMA, anterior, agora: AGORA });

describe('SAA-267 · placar 13 · quantidade de fotos do item', () => {
  it('foto obrigatória já tirada não é pedida de novo', () => {
    expect(oQueFaltaNoItem(COM_FOTO, PROBLEMA, { nova: null, guardadas: 0 })).toBe('Este item pede foto');
    expect(oQueFaltaNoItem(COM_FOTO, PROBLEMA, { nova: null, guardadas: 1 })).toBeUndefined();
  });
});

describe('SAA-267 · placares 4 e 21 · resposta sobre resposta', () => {
  it('a troca fica com hora depois da anterior, mesmo se o relógio do celular voltou', () => {
    expect(gravar(resposta())?.em).toBe('2026-12-03T14:00:00.000Z');
    expect(gravar(resposta({ em: '2026-12-03T15:00:00.000Z' }))?.em).toBe('2026-12-03T15:00:00.001Z');
  });

  it('resposta de versão antiga abre sem medida nem observação', () => {
    const item = pergunta('espaco', 'Espaço', { medida: ESPACO });
    expect(rascunhoInicial(item, resposta())).toEqual({
      situacao: 'problema',
      medidas: [{ pastoId: null, texto: '' }],
      observacao: '',
    });
  });

  it('item sem medida não manda medida; item com medida em branco manda vazia', () => {
    expect(gravar()).not.toHaveProperty('medidas');
    expect(gravar(undefined, pergunta('espaco', 'Espaço', { medida: ESPACO }))?.medidas).toEqual([]);
  });
});

import type { ItemDoCalendarioDaTelaDePlanos } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { calendarioSanitarioDoLido, type LidoDoCalendario } from './calendarioSanitario.ts';
import { itensDaEntradaDoCalendario } from './entradaDoCalendario.ts';

const B19: ItemDoCalendarioDaTelaDePlanos = {
  categoriaId: 'bezerras',
  mes: 3,
  produtoId: 'b19',
  dose: 2,
  unidadeDose: 'ml',
  obrigatorio: true,
};
const CLOSTRIDIOSE: ItemDoCalendarioDaTelaDePlanos = { ...B19, mes: 5, produtoId: 'clostridiose', obrigatorio: false };

const BASE: LidoDoCalendario = {
  ano: 2027,
  revisao: 4,
  categorias: [{ id: 'bezerras', nome: 'Bezerras' }],
  produtos: [
    { id: 'b19', nome: 'Brucelose B19' },
    { id: 'clostridiose', nome: 'Clostridiose' },
  ],
  publicada: { numero: 2, vigenteDesde: '2026-11-30', itens: [B19] },
  rascunho: null,
};

describe('calendário sanitário lido do banco (D-353, D-724)', () => {
  it('versão publicada: célula com o nome do produto e a marca de obrigatória, sem alteração', () => {
    const lido = calendarioSanitarioDoLido(BASE);
    expect(lido).toMatchObject({ titulo: 'Calendário sanitário 2027', versaoPublicada: 2, substitui: 'v1' });
    expect(lido.vigenteDesde).toBe('30/11/2026');
    expect(lido.categorias[0]?.celulas[2]).toEqual({
      texto: 'Brucelose B19 · obrig.',
      itens: [B19],
      obrigatoria: 'sim',
      alterada: 'nao',
      erro: null,
    });
    expect(lido.categorias[0]?.celulas.filter((celula) => celula !== null)).toHaveLength(1);
  });

  it('o rascunho manda na grade e marca o que mudou em relação à versão publicada', () => {
    const lido = calendarioSanitarioDoLido({ ...BASE, rascunho: [CLOSTRIDIOSE] });
    const celulas = lido.categorias[0]?.celulas ?? [];
    expect(celulas[2]).toMatchObject({ texto: 'Removido', alterada: 'sim', itens: [] });
    expect(celulas[4]).toMatchObject({ texto: 'Clostridiose', alterada: 'sim', obrigatoria: 'nao' });
  });

  it('sem versão publicada, a versão é zero e não há vigência', () => {
    const lido = calendarioSanitarioDoLido({ ...BASE, publicada: null, rascunho: [] });
    expect(lido).toMatchObject({ versaoPublicada: 0, substitui: '', vigenteDesde: '' });
    expect(lido.categorias[0]?.celulas.every((celula) => celula === null)).toBe(true);
  });

  it('a entrada do rascunho só é aceita no formato do contrato', () => {
    expect(itensDaEntradaDoCalendario({ itens: [B19] })).toEqual([B19]);
    expect(itensDaEntradaDoCalendario({ itens: [{ ...B19, unidadeDose: 'litro' }] })).toBeUndefined();
    expect(itensDaEntradaDoCalendario({})).toBeUndefined();
  });
});

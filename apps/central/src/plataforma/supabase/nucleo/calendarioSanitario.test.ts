import type { ItemDoCalendarioDaTelaDePlanos } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { calendarioSanitarioDoLido, CATEGORIA_RETIRADA, type LidoDoCalendario } from './calendarioSanitario.ts';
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

const BEZERRAS = { id: 'bezerras', codigo: 'bezerras', nome: 'Bezerras', tecnica: false };

const BASE: LidoDoCalendario = {
  ano: 2027,
  revisao: 4,
  categorias: [BEZERRAS],
  categoriasPublicadas: [BEZERRAS],
  categoriasAnteriores: [],
  produtos: [
    { id: 'b19', nome: 'Brucelose B19' },
    { id: 'clostridiose', nome: 'Clostridiose' },
  ],
  modelos: [],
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

  it('sem versão publicada, o rascunho usa as categorias vigentes', () => {
    const lido = calendarioSanitarioDoLido({
      ...BASE,
      categorias: [{ id: 'novas', codigo: 'novilhas', nome: 'Novilhas', tecnica: false }],
      categoriasPublicadas: [],
      publicada: null,
      rascunho: [{ ...B19, categoriaId: 'novas' }],
    });
    expect(lido.categorias.map(({ nome }) => nome)).toEqual(['Novilhas']);
    expect(lido.categorias[0]?.celulas[2]).toMatchObject({ texto: 'Brucelose B19 · obrig.' });
    expect(lido.categoriasPublicadas).toEqual([]);
  });

  it('publicada na v91 e vigente na v92: o publicado fica na v91 e o rascunho na v92', () => {
    const V1 = { id: 'cat-v1', codigo: 'garrote', nome: 'Garrote da v1', tecnica: false };
    const V2 = { id: 'cat-v2', codigo: 'garrote', nome: 'Garrote da v2', tecnica: false };
    const VACA = { id: 'vaca-v1', codigo: 'vaca', nome: 'Vaca da v1', tecnica: false };
    const doV1 = { ...B19, categoriaId: V1.id };
    const doV2 = { ...B19, categoriaId: V2.id };
    const lido = calendarioSanitarioDoLido({
      ...BASE,
      categorias: [V2],
      categoriasPublicadas: [V1, VACA],
      publicada: { numero: 1, vigenteDesde: '2026-11-30', itens: [doV1] },
      rascunho: [doV2],
    });
    expect(lido.categorias.map(({ nome }) => nome)).toEqual(['Garrote da v2']);
    expect(lido.categorias[0]?.celulas[2]).toMatchObject({ texto: 'Brucelose B19 · obrig.', alterada: 'nao' });
    expect(lido.categoriasPublicadas?.map(({ nome }) => nome)).toEqual(['Garrote da v1', 'Vaca da v1']);
    expect(lido.categoriasPublicadas?.[0]?.celulas[2]).toMatchObject({
      texto: 'Brucelose B19 · obrig.',
      alterada: 'nao',
    });
    expect(lido.categoriasPublicadas?.[1]?.celulas.every((celula) => celula === null)).toBe(true);
  });

  describe('troca do padrão de categorias entre a publicação e a edição (E14.1.1, D-047, D-722)', () => {
    const GARROTE_V91 = { id: 'garrote-v91', codigo: 'garrote', nome: 'Garrote da v91', tecnica: false };
    const VACA_V91 = { id: 'vaca-v91', codigo: 'vaca', nome: 'Vaca da v91', tecnica: false };
    const GARROTE_V92 = { id: 'garrote-v92', codigo: 'garrote', nome: 'Garrote da v92', tecnica: false };
    const NA_V92 = { ...BASE, categorias: [GARROTE_V92], categoriasPublicadas: [GARROTE_V91, VACA_V91] };
    const doGarroteV91 = { ...B19, categoriaId: GARROTE_V91.id };
    const daVacaV91 = { ...CLOSTRIDIOSE, categoriaId: VACA_V91.id };
    const itensDaGrade = (lido: ReturnType<typeof calendarioSanitarioDoLido>) =>
      lido.categorias.flatMap((categoria) => categoria.celulas.flatMap((celula) => celula?.itens ?? []));

    it('sem rascunho, a edição começa na v92 com os itens da v91 de mesmo código, sem alteração', () => {
      const lido = calendarioSanitarioDoLido({
        ...NA_V92,
        publicada: { numero: 1, vigenteDesde: '2026-11-30', itens: [doGarroteV91] },
        rascunho: null,
      });
      expect(lido.categorias.map(({ id, nome }) => `${id}|${nome}`)).toEqual(['garrote-v92|Garrote da v92']);
      expect(lido.categorias[0]?.celulas[2]).toMatchObject({ texto: 'Brucelose B19 · obrig.', alterada: 'nao' });
      expect(itensDaGrade(lido)).toEqual([{ ...B19, categoriaId: GARROTE_V92.id }]);
    });

    it('o rascunho salvo na v91 aparece inteiro na v92 e salvar de novo leva todos os itens (D-896)', () => {
      const lido = calendarioSanitarioDoLido({
        ...NA_V92,
        categorias: [GARROTE_V92],
        categoriasPublicadas: [GARROTE_V92],
        categoriasAnteriores: [GARROTE_V91],
        publicada: { numero: 2, vigenteDesde: '2026-12-02', itens: [] },
        rascunho: [doGarroteV91, { ...CLOSTRIDIOSE, categoriaId: GARROTE_V91.id }],
      });
      expect(lido.categorias).toHaveLength(1);
      expect(itensDaGrade(lido)).toEqual([
        { ...B19, categoriaId: GARROTE_V92.id },
        { ...CLOSTRIDIOSE, categoriaId: GARROTE_V92.id },
      ]);
    });

    it('o item de categoria retirada na v92 aparece como retirada do padrão e não some (D-043)', () => {
      const lido = calendarioSanitarioDoLido({
        ...NA_V92,
        publicada: { numero: 1, vigenteDesde: '2026-11-30', itens: [doGarroteV91, daVacaV91] },
        rascunho: null,
      });
      expect(lido.categorias.map(({ nome, detalhe }) => `${nome}|${detalhe}`)).toEqual([
        'Garrote da v92|',
        `Vaca da v91|${CATEGORIA_RETIRADA}`,
      ]);
      expect(lido.categorias[1]?.celulas[4]).toMatchObject({
        texto: 'Clostridiose',
        alterada: 'nao',
        erro: 'Categoria retirada do padrão: copie para outra categoria ou remova.',
      });
      expect(lido.categorias[0]?.celulas[2]?.erro).toBeNull();
      expect(itensDaGrade(lido)).toContainEqual(daVacaV91);
    });
  });

  it('a entrada do rascunho só é aceita no formato do contrato', () => {
    expect(itensDaEntradaDoCalendario({ itens: [B19] })).toEqual([B19]);
    expect(itensDaEntradaDoCalendario({ itens: [{ ...B19, unidadeDose: 'litro' }] })).toBeUndefined();
    expect(itensDaEntradaDoCalendario({})).toBeUndefined();
  });
});

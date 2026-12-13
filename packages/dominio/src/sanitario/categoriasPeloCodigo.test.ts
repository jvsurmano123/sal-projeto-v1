import { describe, expect, it } from 'vitest';
import { remapearCategoriasPeloCodigo } from './categoriasPeloCodigo.ts';

const GARROTE_V91 = { id: 'garrote-v91', codigo: 'garrote' };
const VACA_V91 = { id: 'vaca-v91', codigo: 'vaca' };
const GARROTE_V92 = { id: 'garrote-v92', codigo: 'garrote' };
const item = (categoriaId: string, mes: number) => ({ categoriaId, mes, produtoId: 'b19' });

describe('remapeamento das categorias pelo código depois de uma troca de padrão (D-047, D-722)', () => {
  it('o item da v91 passa para a categoria da v92 de mesmo código e o resto do item não muda', () => {
    const { naGrade, retirados } = remapearCategoriasPeloCodigo(
      [item('garrote-v91', 3)],
      [GARROTE_V92],
      [GARROTE_V91, VACA_V91],
    );
    expect(naGrade).toEqual([item('garrote-v92', 3)]);
    expect(retirados).toEqual([]);
  });

  it('o item que já está na vigente fica como está', () => {
    const { naGrade } = remapearCategoriasPeloCodigo([item('garrote-v92', 5)], [GARROTE_V92], []);
    expect(naGrade).toEqual([item('garrote-v92', 5)]);
  });

  it('o código que saiu da v92 vira item retirado, sem sumir (D-043)', () => {
    const { naGrade, retirados } = remapearCategoriasPeloCodigo(
      [item('garrote-v91', 3), item('vaca-v91', 4)],
      [GARROTE_V92],
      [GARROTE_V91, VACA_V91],
    );
    expect(naGrade).toEqual([item('garrote-v92', 3)]);
    expect(retirados).toEqual([item('vaca-v91', 4)]);
  });

  it('a categoria sem código conhecido também vira retirada, nunca é descartada', () => {
    const { naGrade, retirados } = remapearCategoriasPeloCodigo([item('desconhecida', 1)], [GARROTE_V92], []);
    expect(naGrade).toEqual([]);
    expect(retirados).toEqual([item('desconhecida', 1)]);
  });
});

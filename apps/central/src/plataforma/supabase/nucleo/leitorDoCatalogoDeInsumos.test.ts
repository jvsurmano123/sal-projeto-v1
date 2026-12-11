import { describe, expect, it } from 'vitest';
import { itensQueFaltamNaFazenda } from './leitorDoCatalogoDeInsumos.ts';

const UREIA = {
  codigo: 'ureia',
  nome: 'Ureia pecuária',
  tipo: 'ingrediente',
  unidade_uso: 'kg',
  insumo_catalogo_id: 'c1',
};
const MILHO = {
  codigo: 'milho',
  nome: 'Milho moído',
  tipo: 'ingrediente',
  unidade_uso: 'kg',
  insumo_catalogo_id: 'c2',
};
const SAL = { codigo: 'sal', nome: 'Sal branco', tipo: 'ingrediente', unidade_uso: 'kg', insumo_catalogo_id: null };

describe('E5.2 · D-963 · novo insumo nasce do catálogo vigente de insumos', () => {
  it('oferece só os itens do catálogo que a fazenda ainda não tem, na ordem do catálogo', () => {
    expect(itensQueFaltamNaFazenda([UREIA, MILHO, SAL], ['c1', null])).toEqual([
      { codigo: 'milho', nome: 'Milho moído', tipo: 'ingrediente', unidade: 'kg' },
      { codigo: 'sal', nome: 'Sal branco', tipo: 'ingrediente', unidade: 'kg' },
    ]);
  });
});

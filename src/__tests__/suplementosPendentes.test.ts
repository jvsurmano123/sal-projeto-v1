/**
 * Suplementos na tela enquanto o cadastro/exclusão ainda está na outbox.
 */
import { describe, expect, it } from 'vitest';
import { mesclarSuplementosPendentes } from '@/features/supplements/hooks/useSuplementosPendentes';
import type { Supplement } from '@/types';

const sal = { id: 'sup-1', farm_id: 'farm-1', name: 'Sal', consumption_g_day: 100 } as Supplement;
const proteinado = { id: 'sup-2', farm_id: 'farm-1', name: 'Proteinado', consumption_g_day: 300 } as Supplement;

describe('mesclarSuplementosPendentes', () => {
  it('sem nada na outbox devolve a mesma lista', () => {
    const base = [sal];
    expect(mesclarSuplementosPendentes(base, [])).toBe(base);
  });

  it('cadastro pendente aparece; exclusão pendente esconde; outra fazenda é ignorada', () => {
    const resultado = mesclarSuplementosPendentes(
      [sal, proteinado],
      [
        { tipo: 'suplemento', payload: { acao: 'criar', id: 'sup-3', farm_id: 'farm-1', name: 'Ração', consumption_g_day: 50 } },
        { tipo: 'suplemento', payload: { acao: 'criar', id: 'sup-4', farm_id: 'farm-2', name: 'Outra', consumption_g_day: 50 } },
        { tipo: 'suplemento', payload: { acao: 'excluir', id: 'sup-2' } },
        { tipo: 'morte', payload: {} },
      ],
      'farm-1',
    );
    expect(resultado.map((s) => s.id)).toEqual(['sup-1', 'sup-3']);
  });

  it('criado e excluído offline em seguida não aparece', () => {
    const resultado = mesclarSuplementosPendentes(
      [sal],
      [
        { tipo: 'suplemento', payload: { acao: 'criar', id: 'sup-3', farm_id: 'farm-1', name: 'Ração', consumption_g_day: 50 } },
        { tipo: 'suplemento', payload: { acao: 'excluir', id: 'sup-3' } },
      ],
      'farm-1',
    );
    expect(resultado.map((s) => s.id)).toEqual(['sup-1']);
  });
});

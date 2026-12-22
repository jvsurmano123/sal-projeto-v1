import type { CofreDoCampo, ItemDaFila } from '@central/aplicacao';
import type { FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, lancamentoDeTeste } from '@central/dominio/testes';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { abrir, esperarNaFila, I } from '../../rotina/testes/apoio.ts';
import {
  ACAO_FEITA,
  ACAO_VENCIDA,
  consultor,
  desligarGps,
  ligarGps,
  pacoteDaVisita,
  preparoCru,
} from './preparoDeTeste.ts';

const EM = '2026-12-03T14:00:00.000Z';
const OPCOES = { usuario: consultor('consultor_secundario'), pacote: pacoteDaVisita({ preparo: preparoCru() }) };

function guardar(cofre: CofreDoCampo, fato: FatoDoCampo, troca: Partial<ItemDaFila> = {}) {
  return cofre.enfileirar({
    fazendaId: I.fazenda,
    autorId: I.usuario,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode',
    situacao: 'aguardando_envio',
    erro: null,
    enviadoEm: null,
    lancamento: lancamentoDeTeste(fato),
    ...troca,
  });
}

beforeEach(ligarGps);
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  desligarGps();
});

describe('SAA-267 · placares 9 e 10 · preparo e fila do celular', () => {
  it('ação gerada nesta visita não entra no que ficou combinado antes', async () => {
    const { cofre } = await abrir('visita/nova', OPCOES);
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    const [aberta] = await esperarNaFila(cofre, 1);
    expect(await screen.findByText('Vedar o pasto')).toBeDefined();
    if (aberta?.tipo !== 'visita_aberta') throw new Error('visita não abriu');
    const payload = {
      acaoId: ACAO_VENCIDA,
      visitaId: aberta.payload.visitaId,
      itemId: 'limpo',
      titulo: 'Vedar o pasto',
      detalhe: null,
      area: 'pastagem',
      prioridade: 'media',
      prazo: '2026-12-10',
      responsavelId: I.usuario,
      em: EM,
    } as const;
    await guardar(cofre, { tipo: 'acao_gerada', payload });
    await waitFor(() => {
      expect(screen.queryByText('Vedar o pasto')).toBeNull();
    });
  });

  it('o motivo de reabrir recusado volta corrigido para a fila', async () => {
    const { cofre } = await abrir('pendencias', OPCOES);
    const payload = { acaoId: ACAO_FEITA, visitaId: null, motivo: 'Faltou', em: EM };
    const recusado = { codigo: 'lancamento_invalido', campo: 'payload.motivo' };
    await guardar(cofre, { tipo: 'acao_reaberta', payload }, { situacao: 'recusado', erro: recusado, enviadoEm: EM });
    fireEvent.click(await screen.findByRole('link', { name: 'Corrigir' }));
    fireEvent.change(await screen.findByLabelText('Por que reabrir?'), { target: { value: 'Faltou um lado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    await waitFor(async () => {
      const [item] = await cofre.lerFila(I.fazenda);
      expect(item).toMatchObject({
        situacao: 'aguardando_envio',
        lancamento: { payload: { motivo: 'Faltou um lado' } },
      });
    });
  });
});

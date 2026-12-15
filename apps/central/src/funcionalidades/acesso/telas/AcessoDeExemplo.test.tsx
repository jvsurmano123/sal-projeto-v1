import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, CENTRAL_COMPLETA, NUCLEO_LIGADO } from '../../../app/cenarioDeTeste';

const abrir = (caminho: string) => abrirCentral({ flags: CENTRAL_COMPLETA, caminho });

describe('D-927 · T-001 · T-003 · entrar com celular saiu do caminho', () => {
  it('com a Central completa ligada, a tela de entrar não mostra "Entrar com celular"', async () => {
    abrir('/entrar');
    expect(await screen.findByRole('heading', { name: 'Entrar na Central' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /celular/i })).toBeNull();
    expect(screen.queryByText(/celular/i)).toBeNull();
  });

  it.each([['/entrar/celular'], ['/primeiro-acesso/celular']])(
    'com a Central completa ligada, %s não abre tela de celular',
    async (caminho) => {
      abrir(caminho);
      await screen.findByRole('heading');
      expect(screen.queryByRole('heading', { name: /Cadastrar celular/ })).toBeNull();
      expect(screen.queryByText(/provedor de SMS/)).toBeNull();
    },
  );
});

describe('T-005 · T-009 · D-845 · convite', () => {
  it.each([
    ['/convite', 'Falta o convite'],
    ['/convite/VENCIDO', 'Convite inválido'],
    ['/signup', 'Falta o convite'],
  ])('%s abre %s', async (caminho, titulo) => {
    abrir(caminho);
    expect(await screen.findByRole('heading', { name: titulo })).toBeTruthy();
  });

  it('com a Central completa desligada, as telas de exemplo não existem', async () => {
    const { roteador } = abrirCentral({ flags: NUCLEO_LIGADO, caminho: '/convite' });
    await screen.findByRole('heading', { name: 'Entrar na Central' });
    expect(roteador.state.location.pathname).toBe('/entrar');
  });
});

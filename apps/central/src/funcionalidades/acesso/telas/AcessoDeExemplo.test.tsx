import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, CENTRAL_COMPLETA, NUCLEO_LIGADO } from '../../../app/cenarioDeTeste';

const abrir = (caminho: string) => abrirCentral({ flags: CENTRAL_COMPLETA, caminho });

describe('T-001 · T-003 · D-314 · entrar com celular depende do provedor de SMS', () => {
  it('mostra o estado real de indisponível e mantém o caminho por e-mail', async () => {
    const { roteador } = abrir('/entrar/celular');
    expect(await screen.findByText(/falta configurar o provedor de SMS/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Entrar com e-mail e senha' }).getAttribute('href')).toBe('/entrar');
    expect(roteador.state.location.pathname).toBe('/entrar/celular');
  });
});

describe('T-005 · T-009 · D-845 · convite', () => {
  it.each([
    ['/convite', 'Falta o convite'],
    ['/convite/VENCIDO', 'Convite inválido'],
    ['/signup', 'Falta o convite'],
    ['/primeiro-acesso/celular', 'Cadastrar celular'],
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

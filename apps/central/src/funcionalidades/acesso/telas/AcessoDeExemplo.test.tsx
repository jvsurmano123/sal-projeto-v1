import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, CENTRAL_COMPLETA, NUCLEO_LIGADO } from '../../../app/cenarioDeTeste';

const abrir = (caminho: string) => abrirCentral({ flags: CENTRAL_COMPLETA, caminho });

describe('T-001 · T-003 · D-314 · entrar com celular é exemplo', () => {
  it('recusa número incompleto e, com o código certo, avisa que a entrada não está ligada', async () => {
    const { roteador } = abrir('/entrar/celular');
    fireEvent.click(await screen.findByRole('button', { name: 'Receber código' }));
    expect(screen.getByRole('alert').textContent).toContain('11 dígitos');
    fireEvent.change(screen.getByLabelText('Número do celular'), { target: { value: '(64) 99812-4410' } });
    fireEvent.click(screen.getByRole('button', { name: 'Receber código' }));
    fireEvent.change(await screen.findByLabelText('Código de 6 números'), { target: { value: '111111' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Código errado')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Código de 6 números'), { target: { value: '481206' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText(/ainda não está ligada/)).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/entrar/celular');
  });
});

describe('T-005 · T-006 · T-009 · D-845 · convite e termo', () => {
  it.each([
    ['/convite', 'Falta o convite'],
    ['/convite/K7P-2QX', 'João Ferraz convidou você'],
    ['/convite/VENCIDO', 'Convite inválido'],
    ['/termo-de-uso', 'Antes de começar'],
    ['/signup', 'Falta o convite'],
    ['/primeiro-acesso/celular', 'Agora, o seu celular'],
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

import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrirIndisponivel(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Indisponível')).toBeTruthy();
  expect(screen.getByText(/Aguarda decisão do dono/)).toBeTruthy();
}

describe('T-270 · entregas', () => {
  it('lista as entregas, mostra versões e simula a entrega ao cliente', async () => {
    abrirComoPapel('consultor', `${BASE}/entregas`);
    expect(await screen.findByRole('heading', { level: 2, name: 'Entregas' })).toBeTruthy();
    expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
    expect(screen.getByText('11 entregas em 2026')).toBeTruthy();
    expect(screen.getAllByText('vencido').length).toBe(2);
    expect(screen.getByText('não vista')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Versões' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Não vista' }));
    expect(within(screen.getByRole('table', { name: 'Entregas ao cliente' })).getAllByRole('row')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /^Todas/ }));

    fireEvent.click(screen.getByRole('button', { name: /Mudou após a entrega · emitir v3/ }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'WhatsApp' }));
    fireEvent.click(within(dialogo).getByRole('button', { name: 'e-mail' }));
    expect(within(dialogo).getByRole('button', { name: 'Escolha um canal' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'e-mail' }));
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Gerar link e compartilhar' }));
    expect(screen.getByText(/Simulado: nada foi gravado/)).toBeTruthy();
  });
});

describe('T-271 · cofre', () => {
  it('mostra o estado real de indisponível, sem dados de exemplo', async () => {
    await abrirIndisponivel('cofre', 'Cofre de documentos');
  });
});

describe('T-272 · dossiê de crédito', () => {
  it('mostra o estado real de indisponível, sem dados de exemplo', async () => {
    await abrirIndisponivel('dossie', 'Dossiê de crédito');
  });
});

describe('T-273 · retrospectiva anual', () => {
  it('mostra o estado real de indisponível, sem dados de exemplo', async () => {
    await abrirIndisponivel('retrospectiva', 'Retrospectiva anual');
  });
});

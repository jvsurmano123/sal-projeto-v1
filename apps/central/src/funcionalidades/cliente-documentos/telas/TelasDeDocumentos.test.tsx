import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-270 · entregas', () => {
  it('lista as entregas, mostra versões e simula a entrega ao cliente', async () => {
    await abrir('entregas', 'Entregas');
    expect(screen.getByText('11 entregas em 2026')).toBeTruthy();
    expect(screen.getByText('Mudou após a entrega · emitir v3')).toBeTruthy();
    expect(screen.getAllByText('Link vencido').length).toBe(2);
    expect(screen.getByRole('list', { name: 'Versões' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Entregar' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'WhatsApp' }));
    fireEvent.click(within(dialogo).getByRole('button', { name: 'e-mail' }));
    expect(within(dialogo).getByRole('button', { name: 'Escolha um canal' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'e-mail' }));
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Entregar ao cliente' }));
    expect(screen.getByText(/Simulado: nada foi gravado/)).toBeTruthy();
  });
});

describe('T-271 · cofre', () => {
  it('avisa os vencimentos e filtra por categoria', async () => {
    await abrir('cofre', 'Cofre de documentos');
    expect(screen.getByRole('alert').textContent).toContain('2 documentos vencem nos próximos 60 dias.');
    fireEvent.click(screen.getByRole('button', { name: /^Laudos e análises/ }));
    const tabela = screen.getByRole('table', { name: 'Documentos do cofre' });
    expect(within(tabela).getByText('Análise de solo · Pasto 12 a 18')).toBeTruthy();
    expect(within(tabela).queryByText('CAR · Fazenda Boa Vista')).toBeNull();
  });
});

describe('T-272 · dossiê de crédito', () => {
  it('mantém as notas privadas fora e bloqueia o PDF sem seções', async () => {
    await abrir('dossie', 'Dossiê de crédito');
    const notas = screen.getByRole('checkbox', { name: /Notas privadas da Máxima/ });
    expect(notas.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/5 seções · ≈ 14 páginas/)).toBeTruthy();
    expect(screen.getByText(/3 lotes sem pesagem aparecem como estimados/)).toBeTruthy();
    for (const caixa of screen.getAllByRole('checkbox', { checked: true })) fireEvent.click(caixa);
    expect(screen.getByRole('button', { name: 'Marque ao menos uma seção' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('T-273 · retrospectiva anual', () => {
  it('marca a lotação como estimada e lista os próximos passos', async () => {
    await abrir('retrospectiva', 'Retrospectiva anual');
    expect(screen.getByText('≈ 0,94')).toBeTruthy();
    expect(screen.getByText('3 lotes sem pesagem')).toBeTruthy();
    expect(screen.getByText('Pesar todos os lotes a cada 90 dias.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entregar ao cliente' }));
    expect(screen.getByText(/Simulado: nada foi gravado/)).toBeTruthy();
  });
});

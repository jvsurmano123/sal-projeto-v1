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
  it('avisa os vencimentos e filtra por categoria', async () => {
    await abrir('cofre', 'Cofre de documentos');
    expect(screen.getByText(/2 vencem nos próximos 60 dias\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Todos · 23' })).toBeTruthy();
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
    expect(screen.getByText(/Lotação aparece como “≈ estimado”/)).toBeTruthy();
    for (const caixa of screen.getAllByRole('checkbox', { checked: true })) fireEvent.click(caixa);
    expect(screen.getByRole('button', { name: 'Marque ao menos uma seção' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('T-273 · retrospectiva anual', () => {
  it('marca a lotação como estimada e lista os próximos passos', async () => {
    await abrir('retrospectiva', 'Retrospectiva 2026');
    expect(screen.getByText('≈ 0,94 UA/ha')).toBeTruthy();
    expect(screen.getByText(/estimada: 3 lotes sem pesagem/)).toBeTruthy();
    expect(screen.getByText(/5% abaixo do planejado/)).toBeTruthy();
    expect(screen.getByDisplayValue(/2\. Pesar todos os lotes a cada 90 dias\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entregar' }));
    expect(screen.getByText(/Simulado: nada foi gravado/)).toBeTruthy();
  });
});

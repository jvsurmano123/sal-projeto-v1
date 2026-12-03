import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-250 · saldos de estoque', () => {
  it('classifica Ok, Baixo e Esgotado, mostra custos e exige o motivo no ajuste', async () => {
    await abrir('saldos', 'Saldos de estoque');
    const tabela = screen.getByRole('table', { name: 'Saldos de estoque' });
    expect(within(tabela).getByText('Esgotado')).toBeTruthy();
    expect(within(tabela).getByText('Baixo')).toBeTruthy();
    expect(within(tabela).getByText('R$ 4.180/t')).toBeTruthy();
    expect(within(tabela).getByText('R$ 98,50/sc')).toBeTruthy();
    expect(screen.getByText('conflito em revisão')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Consumo de Ureia' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ajustar saldo de Ureia pecuária' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Saldo contado'), { target: { value: '900' } });
    expect(within(dialogo).getByRole('button', { name: 'Escreva o motivo' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Motivo do ajuste'), { target: { value: 'contagem física' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Ajustar saldo' }));
    expect(screen.getByText(/Simulado: nada foi gravado/)).toBeTruthy();
  });
});

describe('T-251 · projeção de insumos', () => {
  it('mostra a data de compra por insumo e abre o cálculo por categoria', async () => {
    await abrir('projecao-de-insumos', 'Projeção de insumos');
    expect(screen.getByText('20/01 · 5.000 kg')).toBeTruthy();
    expect(screen.getByText('hoje · esgotado')).toBeTruthy();
    expect(screen.getByText('Desembolso (R$)')).toBeTruthy();
    expect(screen.getByText('até 02/12')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver cálculo de Núcleo Máxima Seca 80' }));
    const gaveta = screen.getByRole('dialog');
    expect(within(gaveta).getByText('Total: ≈ 10.200 kg')).toBeTruthy();
  });
});

describe('T-252 · tabela de preços', () => {
  it('sinaliza preço desatualizado, abre o histórico e simula novo preço', async () => {
    await abrir('tabela-de-precos', 'Tabela de preços do cliente');
    const tabela = screen.getByRole('table', { name: 'Tabela de preços do cliente' });
    expect(within(tabela).getAllByText(/· velho/).length).toBe(2);
    expect(within(tabela).getAllByText('3 versões →').length).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: 'Ver histórico de Ureia pecuária' }));
    expect(within(screen.getByRole('dialog')).getByText('R$ 2.800,00 / t')).toBeTruthy();
  });

  it('exige preço e data para salvar um novo preço', async () => {
    await abrir('tabela-de-precos', 'Tabela de preços do cliente');
    fireEvent.click(screen.getByRole('button', { name: '+ Novo preço' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('button', { name: 'Informe o preço' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(within(dialogo).getByLabelText('Preço'), { target: { value: '3100' } });
    fireEvent.change(within(dialogo).getByLabelText('Vale desde (dd/mm/aaaa)'), { target: { value: '03/12/2026' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar preço' }));
    expect(screen.getByText(/Simulado: nada foi gravado/)).toBeTruthy();
  });
});

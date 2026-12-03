import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrirTela(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-200 e T-201 · telas da aba Visão com dados de exemplo', () => {
  it('T-200 · ver como o cliente esconde índice, visões internas, nota privada e R$, e volta', async () => {
    await abrirTela('pbc', 'Visão · PBC');
    expect(screen.getByText(/Índice de execução/)).toBeTruthy();
    expect(screen.getByText('Custo real')).toBeTruthy();
    expect(screen.getByText(/Mortalidade: gerente novo/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver como o cliente' }));

    expect(screen.queryByText(/Índice de execução/)).toBeNull();
    expect(screen.queryByText('Visões internas')).toBeNull();
    expect(screen.queryByText(/Mortalidade: gerente novo/)).toBeNull();
    expect(screen.queryByText('Custo real')).toBeNull();
    expect(screen.getByText('Suplemento distribuído')).toBeTruthy();
    expect(screen.getByText(/Consumo × PAN: retiro Mata/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Voltar à visão da equipe' }));
    expect(screen.getByText(/Índice de execução/)).toBeTruthy();
  });

  it('T-200 · comparar com a entrada mostra o antes × depois', async () => {
    await abrirTela('pbc', 'Visão · PBC');
    expect(screen.queryByText(/Antes × depois/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Comparar com a entrada' }));

    expect(screen.getByText(/Antes × depois · linha de base/)).toBeTruthy();
    expect(screen.getByText('▲ +35%')).toBeTruthy();
  });

  it('T-200 · a lotação abre a gaveta de detalhe e a nota salva avisa que nada foi gravado', async () => {
    await abrirTela('pbc', 'Visão · PBC');

    fireEvent.click(screen.getByRole('button', { name: 'Lotação: abrir o detalhamento' }));
    const gaveta = screen.getByRole('dialog');
    expect(within(gaveta).getByRole('table', { name: 'Lotação por pasto' })).toBeTruthy();
    fireEvent.change(within(gaveta).getByLabelText('Nota sobre este indicador'), {
      target: { value: 'Transferir o lote 07 quando sair a vedação.' },
    });
    fireEvent.click(within(gaveta).getByRole('radio', { name: /Privada/ }));
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Salvar nota' }));

    expect(screen.getByText('Simulado: nada foi gravado (dados de exemplo)').getAttribute('role')).toBe('status');
    expect(screen.getByText('Transferir o lote 07 quando sair a vedação.')).toBeTruthy();
  });

  it('T-201 · linha do tempo: o chip de alertas filtra o feed e o período recalcula os totais', async () => {
    await abrirTela('linha-do-tempo', 'Linha do tempo da fazenda');
    expect(screen.getByRole('button', { name: 'Todos · 8' })).toBeTruthy();
    expect(screen.getByText(/Pesagem · Lote 07/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Alertas · 2' }));
    expect(screen.queryByText(/Pesagem · Lote 07/)).toBeNull();

    fireEvent.change(screen.getByLabelText('Período'), { target: { value: '7' } });
    expect(screen.getByRole('button', { name: 'Alertas · 1' })).toBeTruthy();
  });
});

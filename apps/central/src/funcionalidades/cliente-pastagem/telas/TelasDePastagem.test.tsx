import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-230 · mapa e pastos', () => {
  it('pinta o mapa por indicador, sincroniza o painel e exclui em massa de forma simulada', async () => {
    await abrir('mapa', 'Mapa e pastos');
    expect(screen.getByText(/Mapa offline baixado · 28\/11 · 46 MB/)).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'Pasto Baixadão' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Mata 2:/ }));
    expect(screen.getByRole('complementary', { name: 'Pasto Mata 2' })).toBeTruthy();
    expect(screen.getByText(/Lotado · 134%/, { selector: 'aside span' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Condição' }));
    expect(screen.getByText('Condição do pasto')).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Marcar Mata 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir selecionados' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: /^Excluir 1 pastos/ }));
    expect(
      screen.getAllByRole('status').some((aviso) => aviso.textContent.includes('Simulado: nada foi gravado')),
    ).toBe(true);
  });
});

describe('T-233 · tratos culturais', () => {
  it('abre a operação, mostra a execução por pasto e cria rascunho ao editar', async () => {
    await abrir('tratos', 'Tratos culturais');
    expect(screen.getByText('Publicado v3')).toBeTruthy();
    expect(screen.getByText(/264 de 180 ha\?/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Editar \(cria rascunho v4\)/ }));
    expect(screen.getByRole('region', { name: 'Documento Plano de tratos 2026/27' })).toBeTruthy();
  });
});

describe('T-235 · áreas integradas e chuva', () => {
  it('troca de pluviômetro e recalcula o comparativo', async () => {
    await abrir('areas-e-chuva', 'Áreas integradas e chuva');
    expect(screen.getByText('1.090')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Barreiro/ }));
    expect(screen.queryByText('1.090')).toBeNull();
    expect(screen.getByText('1.000')).toBeTruthy();
  });
});

describe('T-236 · análise de pastagens', () => {
  it('filtra por retiro e abre a lista de uma espécie', async () => {
    await abrir('analise-de-pastagens', 'Análise de pastagens');
    fireEvent.click(screen.getByRole('button', { name: /^Marandu/ }));
    expect(screen.getByRole('region', { name: /Marandu · 5 pastos/ })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Retiro'), { target: { value: 'Mata' } });
    expect(screen.getByText('Cabeças nos pastos')).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Marandu · 5 pastos/ })).toBeNull();
  });
});

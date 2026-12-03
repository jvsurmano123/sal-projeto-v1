import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-221 · fechamento de consumo', () => {
  it('mostra a tabela com o total e leva do rascunho à aprovação do gestor', async () => {
    await abrir('fechamento-de-consumo', 'Fechamento de consumo');
    const tabela = screen.getByRole('table', { name: 'Fechamento por categoria' });
    expect(within(tabela).getByText('Total da fazenda')).toBeTruthy();
    expect(screen.getByText(/dados até 30\/11 · prazo de entrega 10\/12/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar' }));
    expect(screen.getByText('Sugestão aceita · fórmula v5')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Entregar fechamento' }));
    expect(screen.getByRole('dialog', { name: /^Publicar o Fechamento de consumo/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    expect(screen.getByRole('dialog', { name: 'Enviar para aprovação do gestor' })).toBeTruthy();
  });

  it('abre o histórico de versões com o aviso de mudança após a entrega', async () => {
    await abrir('fechamento-de-consumo', 'Fechamento de consumo');
    fireEvent.click(screen.getByRole('button', { name: 'Histórico de versões' }));
    expect(screen.getByText('Entregue 08/11')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Emitir revisão' })).toBeTruthy();
  });
});

describe('T-222 · suplementos e fórmulas', () => {
  it('troca a fórmula selecionada e salva como nova versão de forma simulada', async () => {
    await abrir('formulas', 'Suplementos e fórmulas');
    expect(screen.getByRole('table', { name: 'Ingredientes da fórmula' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Fórmula de Mineral/ }));
    expect(screen.getByRole('heading', { level: 3, name: /^Mineral/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Salvar como v/ }));
    expect(screen.getByText(/Simulado: nada foi gravado/)).toBeTruthy();
  });
});

describe('T-223 · dieta planejada', () => {
  it('abre o sistema de terminação e a projeção de insumos', async () => {
    await abrir('dieta-planejada', 'Dieta planejada');
    expect(screen.getByRole('group', { name: 'Sistema de terminação' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Abrir projeção de insumos/ })).toBeTruthy();
  });
});

describe('T-224 · confinamento', () => {
  it('lista os giros e exporta de forma simulada', async () => {
    await abrir('confinamento', 'Confinamento');
    expect(screen.getByRole('combobox', { name: 'Retiro' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    expect(screen.getByText(/Simulado: nada foi gravado/)).toBeTruthy();
  });
});

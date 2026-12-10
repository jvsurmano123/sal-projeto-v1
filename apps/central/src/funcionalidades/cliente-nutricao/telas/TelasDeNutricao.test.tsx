import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(screen.queryByText('Dados de exemplo')).toBeNull();
}

describe('T-221 a T-224 · nutrição contra o estado real', () => {
  it('T-221 · fechamento sem distribuição mostra o estado real do mês', async () => {
    await abrir('fechamento-de-consumo', 'Fechamento de consumo');
    expect(await screen.findByRole('region', { name: 'Documento Fechamento de consumo' })).toBeTruthy();
  });

  it('T-222 · fórmulas sem suplemento mostra o vazio real', async () => {
    await abrir('formulas', 'Suplementos e fórmulas');
    expect(await screen.findByRole('form', { name: 'Novo suplemento' })).toBeTruthy();
  });

  it('T-223 · dieta sem sistema mostra o vazio real e a ação de criar', async () => {
    await abrir('dieta-planejada', 'Dieta planejada');
    expect(await screen.findByText('Nenhum sistema cadastrado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+ Sistema' }));
    expect(screen.getByDisplayValue('Novo sistema')).toBeTruthy();
    expect(screen.getByDisplayValue('Nova fase')).toBeTruthy();
  });

  it('T-224 · confinamento sem giro mostra o vazio real e o editor', async () => {
    await abrir('confinamento', 'Confinamento');
    expect(await screen.findByText('Nenhum giro neste retiro e ano.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+ Novo giro' }));
    expect(screen.getByText('Novo giro de confinamento')).toBeTruthy();
  });
});

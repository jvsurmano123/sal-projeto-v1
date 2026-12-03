import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarraDeUso, Numero } from './Superficies.tsx';

describe('DESIGN 4.2 · cartão de indicador', () => {
  it('mostra a unidade junto do valor, menor e em muted', () => {
    render(<Numero rotulo="Consumo" valor="182" unidade="g/cab/dia" />);
    const unidade = screen.getByText('g/cab/dia');
    expect(unidade.className).toContain('text-muted-foreground');
    expect(unidade.parentElement?.textContent).toBe('182g/cab/dia');
  });
});

describe('T-309 · barra de uso da cota', () => {
  it.each([
    [80, 'bg-status-ok'],
    [90, 'bg-status-warning'],
    [100, 'bg-status-danger'],
  ])('%i%% usa %s', (percentual, cor) => {
    render(<BarraDeUso rotulo="Cota" percentual={percentual} />);
    const barra = screen.getByRole('meter', { name: 'Cota' }).querySelector(`.${cor}`);
    expect(barra).not.toBeNull();
  });
});

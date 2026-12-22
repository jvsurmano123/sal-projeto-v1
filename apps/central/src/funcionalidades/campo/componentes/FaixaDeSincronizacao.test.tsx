import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { EstadoDaFaixa } from './estadoDaFaixa.ts';
import { FaixaDeSincronizacao } from './FaixaDeSincronizacao.tsx';

function faixa(estado: EstadoDaFaixa, fotos = 0): HTMLElement {
  render(
    <MemoryRouter>
      <FaixaDeSincronizacao
        estado={estado}
        momento={{ agora: 0, semSinalDesde: null }}
        para="/pendencias"
        fotos={fotos}
      />
    </MemoryRouter>,
  );
  return screen.getByRole('status');
}

describe('G5 · faixa com internet e lançamentos parados', () => {
  it.each([
    [1, 0, '1 lançamento esperando envio'],
    [2, 0, '2 lançamentos esperando envio'],
    [2, 1, '2 lançamentos esperando envio1 foto no Wi-Fi'],
    [1, 3, '1 lançamento esperando envio3 fotos no Wi-Fi'],
  ])('%i lançamentos e %i fotos: %s', (pendentes, fotos, texto) => {
    const elemento = faixa({ tipo: 'esperando_envio', pendentes }, fotos);
    expect(elemento.textContent).toBe(texto);
    expect(elemento.className).toContain('text-status-info');
    expect(elemento.getAttribute('href')).toBe('/pendencias');
  });

  it('sem internet continua dizendo sem sinal', () => {
    expect(faixa({ tipo: 'sem_sinal', pendentes: 1 }).textContent).toBe('Sem sinal · 1 no aparelho');
  });
});

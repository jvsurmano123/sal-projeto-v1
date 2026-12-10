import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const TEXTO_DA_FAIXA = 'Ambiente de validação';

async function abrirComAmbiente(nome: string) {
  vi.stubEnv('VITE_AMBIENTE', nome);
  vi.resetModules();
  const { FaixaDoAmbienteDeValidacao } = await import('./FaixaDoAmbienteDeValidacao.tsx');
  render(<FaixaDoAmbienteDeValidacao />);
}

describe('D-997 · A3 · a faixa "Ambiente de validação" só aparece na homologação', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('na homologação, a casca mostra a faixa', async () => {
    await abrirComAmbiente('homologacao');

    expect(screen.getByText(TEXTO_DA_FAIXA)).toBeTruthy();
    expect(screen.getByText('Dados de teste')).toBeTruthy();
  });

  it('na produção, a casca não mostra a faixa', async () => {
    await abrirComAmbiente('producao');

    expect(screen.queryByText(TEXTO_DA_FAIXA)).toBeNull();
  });

  it('sem a variável, o build é produção e a faixa não aparece', async () => {
    vi.unstubAllEnvs();
    vi.resetModules();
    const { FaixaDoAmbienteDeValidacao } = await import('./FaixaDoAmbienteDeValidacao.tsx');
    render(<FaixaDoAmbienteDeValidacao />);

    expect(screen.queryByText(TEXTO_DA_FAIXA)).toBeNull();
  });
});

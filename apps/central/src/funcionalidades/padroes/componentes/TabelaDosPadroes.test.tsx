import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TabelaDosPadroes, type LinhaDoPadrao } from './TabelaDosPadroes.tsx';

function linha(chave: string, codigo: string, nome: string): LinhaDoPadrao {
  return {
    chave,
    codigo,
    nome,
    endereco: '/padroes',
    consumidor: 'Núcleo',
    disponivel: true,
    versaoEmUso: 'v1',
    publicada: '01/01/2026',
    rascunho: undefined,
  };
}

const ERRO_DE_CHAVE = /same key|mesma chave/i;

describe('T-612 · a chave da linha vem do id, não do código e do nome', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('duas linhas com o mesmo código e o mesmo nome não geram aviso de chave', () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <MemoryRouter>
        <TabelaDosPadroes linhas={[linha('raca-a', 'T-612', 'Raças'), linha('raca-b', 'T-612', 'Raças')]} />
      </MemoryRouter>,
    );
    expect(erro.mock.calls.some(([mensagem]) => ERRO_DE_CHAVE.test(String(mensagem)))).toBe(false);
  });
});

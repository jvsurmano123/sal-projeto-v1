import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Aplicacao } from './aplicacao.tsx';
import type { Ambiente } from './ambiente';
import { FalhaAoAbrirACentral } from './falhaAoAbrirACentral.tsx';

const AMBIENTE: Ambiente = {
  supabase: { url: 'https://example.supabase.co', chavePublica: 'dummy' },
  enderecoDoAppAtual: 'https://app.example.com/',
  nome: 'producao',
};

const COMPOSICAO_INDISPONIVEL = () => Promise.reject(new Error('Failed to fetch dynamically imported module'));

describe('D-743 · divisão do bundle por rota · a composição carregada sob demanda', () => {
  it('quando o chunk da composição falha, mostra o erro com o botão de recarregar em vez de ficar no carregando', async () => {
    render(<Aplicacao ambiente={AMBIENTE} carregar={COMPOSICAO_INDISPONIVEL} />);

    expect(await screen.findByRole('heading', { name: 'Não foi possível abrir a Central' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recarregar' })).toBeTruthy();
    expect(screen.queryByText('Abrindo a Central…')).toBeNull();
  });

  it('o botão Recarregar dispara a recarga pedida pela tela de erro', () => {
    const recarregar = vi.fn();
    render(<FalhaAoAbrirACentral aoRecarregar={recarregar} />);

    fireEvent.click(screen.getByRole('button', { name: 'Recarregar' }));

    expect(recarregar).toHaveBeenCalledTimes(1);
  });
});

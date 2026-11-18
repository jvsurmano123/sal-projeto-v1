/** Issue #36: a linha do lote com lançamento pendente/falho tem marca visível. */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { calcularMarcasDosLotes } from '@/features/herd/utils/marcasDosLotes';
import { MarcaDoLoteBadge } from '@/features/herd/components/MarcaDoLote';
import { AvisoLancamentosParados } from '@/features/herd/components/AvisoLancamentosParados';
import { MemoryRouter } from 'react-router-dom';

const item = (id: string, estado: 'pendente' | 'falhou', bloqueadoPor?: string) => ({ id, estado, bloqueadoPor }) as never;

describe('calcularMarcasDosLotes', () => {
  it('pendente, falhou e bloqueado por falha; falhou vence pendente no mesmo lote', () => {
    const marcas = calcularMarcasDosLotes(
      [item('a', 'pendente'), item('b', 'falhou'), item('c', 'pendente', 'b'), item('d', 'pendente')],
      [
        { tipo: 'animais_lote', loteId: 'L1', delta: -2, itemId: 'a' },
        { tipo: 'animais_lote', loteId: 'L2', delta: -2, itemId: 'b' },
        { tipo: 'animais_lote', loteId: 'L3', delta: 4, itemId: 'c' },
        { tipo: 'lote_alterado', loteId: 'L2', campos: { name: 'x' }, itemId: 'd' },
        { tipo: 'pasto_abastecido', pastoId: 'p', data: '2026-11-10', itemId: 'a' },
      ],
    );
    expect(Object.fromEntries(marcas)).toEqual({ L1: 'pendente', L2: 'falhou', L3: 'falhou' });
  });
});

describe('MarcaDoLoteBadge', () => {
  it('mostra "Não enviado" e "Com problema"; sem marca não mostra nada', () => {
    const { rerender, container } = render(<MarcaDoLoteBadge marca="pendente" />);
    expect(screen.getByText('Não enviado')).toBeInTheDocument();
    rerender(<MarcaDoLoteBadge marca="falhou" />);
    expect(screen.getByText('Com problema')).toBeInTheDocument();
    rerender(<MarcaDoLoteBadge />);
    expect(container).toBeEmptyDOMElement();
  });

  it('um único selo por lote: problema > reversão pendente > não enviado (nunca juntos)', () => {
    const { rerender } = render(<MarcaDoLoteBadge marca="pendente" reversaoPendente />);
    expect(screen.getByText('Reversão pendente')).toBeInTheDocument();
    expect(screen.queryByText('Não enviado')).not.toBeInTheDocument();
    rerender(<MarcaDoLoteBadge marca="falhou" reversaoPendente />);
    expect(screen.getByText('Com problema')).toBeInTheDocument();
    expect(screen.queryByText('Reversão pendente')).not.toBeInTheDocument();
    rerender(<MarcaDoLoteBadge reversaoPendente />);
    expect(screen.getByText('Reversão pendente')).toBeInTheDocument();
  });
});

describe('AvisoLancamentosParados', () => {
  it('avisa claramente que os parados não entram na contagem e leva a Pendências; zero não mostra nada', () => {
    const { rerender, container } = render(<MemoryRouter><AvisoLancamentosParados quantidade={2} /></MemoryRouter>);
    expect(screen.getByRole('status')).toHaveTextContent('2 lançamentos estão parados');
    expect(screen.getByRole('status')).toHaveTextContent(/não entram na contagem de animais/);
    expect(screen.getByRole('link', { name: /Resolver em Pendências/ })).toHaveAttribute('href', '/pendencias');
    rerender(<MemoryRouter><AvisoLancamentosParados quantidade={1} /></MemoryRouter>);
    expect(screen.getByRole('status')).toHaveTextContent('1 lançamento está parado');
    rerender(<MemoryRouter><AvisoLancamentosParados quantidade={0} /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});

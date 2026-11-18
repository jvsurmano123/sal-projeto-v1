/** Issue #36: a linha do lote com lançamento pendente/falho tem marca visível. */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { calcularMarcasDosLotes } from '@/features/herd/utils/marcasDosLotes';
import { MarcaDoLoteBadge } from '@/features/herd/components/MarcaDoLote';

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
});

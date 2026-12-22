import type { VisitaDaTelaDeRotina } from '@central/aplicacao';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { TabelaDeVisitas } from './TabelaDeVisitas.tsx';
import { VISITA_COM_FALHA } from './visitaDoHistorico.ts';

function visita(id: string, relatorio: VisitaDaTelaDeRotina['relatorio']): VisitaDaTelaDeRotina {
  return { id, data: `dia ${id}`, tipo: 'Visita técnica', quem: 'Ana Prado', relatorio, resultado: null };
}

const VISITAS: ReadonlyArray<VisitaDaTelaDeRotina> = [
  visita('v1', { situacao: 'agendada', texto: 'Agendada' }),
  visita('v2', { situacao: 'rascunho', texto: 'Falta entregar' }),
  visita('v3', { situacao: 'entregue', texto: 'Entregue em 21/12 às 18:20 · versão 1' }),
  { ...visita('v4', { situacao: 'agendada', texto: 'Agendada' }), falha: 'ilegivel' },
];

function enderecos(linha: HTMLElement | undefined) {
  if (linha === undefined) throw new Error('A linha da visita não apareceu.');
  return within(linha)
    .queryAllByRole('link')
    .map((link) => link.getAttribute('href'));
}

describe('SAA-267 · placar 18 · histórico de visitas do cliente', () => {
  it('abre a visita e o relatório, e a visita ilegível avisa sem esconder as outras', () => {
    render(
      <MemoryRouter>
        <TabelaDeVisitas visitas={VISITAS} />
      </MemoryRouter>,
    );
    const [, agendada, pendente, entregue, ilegivel] = screen.getAllByRole('row');
    expect(enderecos(agendada)).toEqual(['/visitas/v1']);
    expect(enderecos(pendente)).toEqual(['/visitas/v2', '/visitas/v2/relatorio']);
    expect(enderecos(entregue)).toEqual(['/visitas/v3', '/visitas/v3/relatorio']);
    expect(enderecos(ilegivel)).toEqual([]);
    expect(entregue?.textContent).toContain('Entregue em 21/12 às 18:20 · versão 1');
    expect(ilegivel?.textContent).toContain(VISITA_COM_FALHA);
    expect(screen.getByRole('link', { name: 'Abrir relatório de dia v3' })).toBeTruthy();
  });
});

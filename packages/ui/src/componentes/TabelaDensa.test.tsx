import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import { corDoToken } from '../testes/estilos';
import { noPaper, TabelaDensa, type ColunaDaTabela } from './TabelaDensa';
import historias from './TabelaDensa.stories';

type Lote = { codigo: string; pasto: string; cabecas: number };

const LOTES: readonly Lote[] = [
  { codigo: 'L-07 Vacas paridas', pasto: 'Baixadão', cabecas: 612 },
  { codigo: 'L-14 Garrotes', pasto: 'Aroeira', cabecas: 412 },
  { codigo: 'L-03 Bois terminação', pasto: 'Jatobá', cabecas: 286 },
];

const COLUNAS: readonly ColunaDaTabela<Lote>[] = [
  { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (lote) => lote.codigo, ordenarPor: (lote) => lote.codigo },
  { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (lote) => lote.pasto },
  {
    id: 'cabecas',
    titulo: 'Cab',
    tipo: 'numero',
    celula: (lote) => lote.cabecas.toLocaleString('pt-BR'),
    ordenarPor: (lote) => lote.cabecas,
  },
];

const somar = (lotes: readonly Lote[]) => lotes.reduce((soma, lote) => soma + lote.cabecas, 0);

const desenharTabela = (situacao: 'pronta' | 'carregando' = 'pronta') =>
  render(
    <TabelaDensa
      rotulo="Lotes"
      colunas={COLUNAS}
      linhas={LOTES}
      chaveDaLinha={(lote) => lote.codigo}
      busca={{ rotulo: 'Buscar lote', textoDaLinha: (lote) => `${lote.codigo} ${lote.pasto}` }}
      contador={(lotes) => `${String(lotes.length)} lotes · ${somar(lotes).toLocaleString('pt-BR')} cab`}
      vazio="Nenhum lote encontrado."
      total={(lotes) => ({ cabecas: somar(lotes).toLocaleString('pt-BR') })}
      situacao={situacao}
    />,
  );

const tabela = () => screen.getByRole('table', { name: 'Lotes' });

const linhasDoCorpo = () => {
  const corpo = tabela().querySelector('tbody');
  if (!corpo) throw new Error('tabela sem corpo');
  return within(corpo).getAllByRole('row');
};

const primeirasCelulas = () => linhasDoCorpo().map((linha) => within(linha).getAllByRole('rowheader')[0]?.textContent);

const cabecalho = (titulo: string) => screen.getByRole('columnheader', { name: new RegExp(titulo) });

afterEach(() => {
  cleanup();
});

describe('DESIGN.md 4.2 · tabela densa com linha de 36 px e cabeçalho em bg-secondary', () => {
  it('cada linha do corpo tem 36 px de altura', () => {
    desenharTabela();

    for (const linha of linhasDoCorpo()) expect(linha.getBoundingClientRect().height).toBe(36);
  });

  it('o cabeçalho usa o fundo secondary e texto de 12 px 600', () => {
    desenharTabela();
    const estilo = getComputedStyle(cabecalho('Pasto'));

    expect(estilo.backgroundColor).toBe(corDoToken('--secondary'));
    expect(estilo.fontSize).toBe('12px');
    expect(estilo.fontWeight).toBe('600');
  });

  it('a tabela tem cantos retos e borda decorativa', () => {
    desenharTabela();
    const moldura = tabela().parentElement;
    if (!moldura) throw new Error('tabela sem moldura');

    expect(getComputedStyle(moldura).borderRadius).toBe('0px');
    expect(getComputedStyle(moldura).borderTopColor).toBe(corDoToken('--border'));
  });
});

describe('DESIGN.md 4.2 · ordenação pelo cabeçalho', () => {
  it('clicar no cabeçalho ordena crescente e de novo decrescente, com aria-sort', async () => {
    desenharTabela();

    await userEvent.click(screen.getByRole('button', { name: 'Cab' }));
    expect(primeirasCelulas()).toEqual(['L-03 Bois terminação', 'L-14 Garrotes', 'L-07 Vacas paridas']);
    expect(cabecalho('Cab').getAttribute('aria-sort')).toBe('ascending');

    await userEvent.click(screen.getByRole('button', { name: 'Cab' }));
    expect(primeirasCelulas()).toEqual(['L-07 Vacas paridas', 'L-14 Garrotes', 'L-03 Bois terminação']);
    expect(cabecalho('Cab').getAttribute('aria-sort')).toBe('descending');
  });

  it('texto ordena em ordem natural do português', async () => {
    desenharTabela();

    await userEvent.click(screen.getByRole('button', { name: 'Lote' }));

    expect(primeirasCelulas()).toEqual(['L-03 Bois terminação', 'L-07 Vacas paridas', 'L-14 Garrotes']);
  });

  it('coluna sem ordenação não tem botão nem aria-sort', () => {
    desenharTabela();

    expect(screen.queryByRole('button', { name: 'Pasto' })).toBeNull();
    expect(cabecalho('Pasto').hasAttribute('aria-sort')).toBe(false);
  });
});

describe('DESIGN.md 7 · números tabulares e alinhados à direita', () => {
  it('a célula de número fica à direita com tabular-nums e o texto à esquerda', () => {
    desenharTabela();
    const numero = screen.getByText('612');
    const texto = screen.getByText('Baixadão');

    expect(getComputedStyle(numero).textAlign).toBe('right');
    expect(getComputedStyle(numero).fontVariantNumeric).toBe('tabular-nums');
    expect(getComputedStyle(texto).textAlign).toBe('left');
  });
});

describe('DESIGN.md 4.2 · linha de total com borda superior em foreground', () => {
  it('o total soma as linhas e tem a borda de cima na cor do texto', () => {
    desenharTabela();
    const total = screen.getByRole('rowheader', { name: 'Total' }).closest('tr');
    if (!total) throw new Error('sem linha de total');

    expect(within(total).getByText('1.310')).toBeTruthy();
    expect(getComputedStyle(total).borderTopColor).toBe(corDoToken('--foreground'));
  });
});

describe('DESIGN.md 4.2 · busca e contador', () => {
  it('a busca filtra as linhas e o contador e o total acompanham', async () => {
    desenharTabela();

    await userEvent.fill(screen.getByRole('searchbox', { name: 'Buscar lote' }), 'garrote');

    expect(primeirasCelulas()).toEqual(['L-14 Garrotes']);
    expect(screen.getByRole('status').textContent).toBe('1 lotes · 412 cab');
    expect(screen.getByRole('rowheader', { name: 'Total' }).closest('tr')?.textContent).toContain('412');
  });

  it('a busca ignora acento e maiúscula', async () => {
    desenharTabela();

    await userEvent.fill(screen.getByRole('searchbox', { name: 'Buscar lote' }), 'BAIXADAO');

    expect(primeirasCelulas()).toEqual(['L-07 Vacas paridas']);
  });

  it('busca sem resultado mostra o vazio e esconde o total', async () => {
    desenharTabela();

    await userEvent.fill(screen.getByRole('searchbox', { name: 'Buscar lote' }), 'inexistente');

    expect(screen.getByText('Nenhum lote encontrado.')).toBeTruthy();
    expect(screen.queryByRole('rowheader', { name: 'Total' })).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('0 lotes · 0 cab');
  });
});

describe('ENG-059 · carregando', () => {
  it('mostra linhas de esqueleto, aria-busy e nenhum número', () => {
    desenharTabela('carregando');

    expect(tabela().getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe('Carregando…');
    expect(screen.queryByText('612')).toBeNull();
    expect(screen.queryByRole('rowheader', { name: 'Total' })).toBeNull();
    expect(linhasDoCorpo()).toHaveLength(5);
  });
});

describe('ENG-166 · a tabela cita o nó do Paper', () => {
  it('a história do Storybook usa o caminho do Paper como título', () => {
    expect(historias.title).toBe(noPaper);
  });
});

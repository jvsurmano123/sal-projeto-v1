import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCarteira, comDoisClientes, comTresClientes } from './carteiraDeTeste.ts';

const RIO_MANSO = 'Pecuária Rio Manso';
const PASTO_ALTO = 'Pecuária Pasto Alto';
const EXEMPLO = 'Agropecuária Exemplo';

async function tabelaPronta(): Promise<HTMLElement> {
  await screen.findByText('41');
  return screen.getByRole('table');
}

function ordemDosClientes(tabela: HTMLElement): ReadonlyArray<string | null> {
  return within(tabela)
    .getAllByRole('link')
    .map((link) => link.textContent);
}

function linhaDo(tabela: HTMLElement, cliente: string): HTMLElement {
  return within(tabela).getByRole('row', { name: new RegExp(cliente, 'u') });
}

function celulaDaSaude(tabela: HTMLElement, cliente: string): HTMLElement {
  const [saude] = within(linhaDo(tabela, cliente)).getAllByRole('cell');
  if (saude === undefined) throw new Error(`a linha de ${cliente} não tem a coluna Saúde`);
  return saude;
}

function ordenarPor(tabela: HTMLElement, titulo: string): HTMLElement {
  fireEvent.click(within(tabela).getByRole('button', { name: titulo }));
  return within(tabela).getByRole('columnheader', { name: titulo });
}

describe('T-101 · colunas da carteira', () => {
  it('a última visita mostra o dia e há quantos dias foi', async () => {
    abrirCarteira(comDoisClientes());
    const linha = linhaDo(await tabelaPronta(), RIO_MANSO);

    expect(within(linha).getByText('20/11/2026')).toBeTruthy();
    expect(within(linha).getByText('há 12 dias')).toBeTruthy();
  });

  it('DESIGN.md §2.1 · a nota vem com a palavra do semáforo: Na meta, Atenção ou Crítico', async () => {
    abrirCarteira(comTresClientes());
    const tabela = await tabelaPronta();

    expect(within(celulaDaSaude(tabela, EXEMPLO)).getByText('Na meta')).toBeTruthy();
    expect(within(celulaDaSaude(tabela, PASTO_ALTO)).getByText('Atenção')).toBeTruthy();
    expect(within(celulaDaSaude(tabela, RIO_MANSO)).getByText('Crítico')).toBeTruthy();
  });

  it('D-988 · cliente sem nota mostra "sem nota ainda" no lugar do número', async () => {
    abrirCarteira();

    await screen.findByText('sem nota ainda');
    const saude = celulaDaSaude(screen.getByRole('table'), EXEMPLO);
    expect(saude.textContent).toBe('sem nota ainda');
    expect(saude.querySelector('[data-estado]')).toBeNull();
  });

  it('D-624 · o filtro Renovação em 60 dias deixa só quem renova logo', async () => {
    abrirCarteira(comTresClientes());
    const tabela = await tabelaPronta();

    fireEvent.click(screen.getByRole('button', { name: 'Renovação em 60 dias · 1' }));

    expect(ordemDosClientes(tabela)).toEqual([RIO_MANSO]);
  });
});

describe('T-101 · ordenar a carteira pelos títulos', () => {
  it('Saúde ordena da pior para a melhor e, no segundo clique, da melhor para a pior', async () => {
    abrirCarteira(comTresClientes());
    const tabela = await tabelaPronta();
    expect(within(tabela).getByRole('columnheader', { name: 'Saúde' }).getAttribute('aria-sort')).toBe('none');

    expect(ordenarPor(tabela, 'Saúde').getAttribute('aria-sort')).toBe('ascending');
    expect(ordemDosClientes(tabela)).toEqual([RIO_MANSO, PASTO_ALTO, EXEMPLO]);

    expect(ordenarPor(tabela, 'Saúde').getAttribute('aria-sort')).toBe('descending');
    expect(ordemDosClientes(tabela)).toEqual([EXEMPLO, PASTO_ALTO, RIO_MANSO]);
  });

  it('Renovação ordena pelo fim do contrato, com quem não tem contrato antes', async () => {
    abrirCarteira(comTresClientes());
    const tabela = await tabelaPronta();

    expect(ordenarPor(tabela, 'Renovação').getAttribute('aria-sort')).toBe('ascending');
    expect(ordemDosClientes(tabela)).toEqual([EXEMPLO, RIO_MANSO, PASTO_ALTO]);
    expect(within(tabela).getByRole('columnheader', { name: 'Saúde' }).getAttribute('aria-sort')).toBe('none');

    expect(ordenarPor(tabela, 'Renovação').getAttribute('aria-sort')).toBe('descending');
    expect(ordemDosClientes(tabela)).toEqual([PASTO_ALTO, RIO_MANSO, EXEMPLO]);
  });

  it('Última visita ordena da visita mais antiga para a mais recente e inverte no segundo clique', async () => {
    abrirCarteira(comTresClientes());
    const tabela = await tabelaPronta();

    expect(ordenarPor(tabela, 'Última visita').getAttribute('aria-sort')).toBe('ascending');
    expect(ordemDosClientes(tabela)).toEqual([PASTO_ALTO, RIO_MANSO, EXEMPLO]);

    expect(ordenarPor(tabela, 'Última visita').getAttribute('aria-sort')).toBe('descending');
    expect(ordemDosClientes(tabela)).toEqual([EXEMPLO, RIO_MANSO, PASTO_ALTO]);
  });
});

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { abrir, esperarNaFila, I } from './apoio.ts';

afterEach(cleanup);

describe('T-560 · sanitário do mês', () => {
  it('mostra o lote a fazer e dá baixa em todas as cabeças que faltam', async () => {
    const { cofre } = await abrir('sanitario');
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar · 100 cab' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({
      tipo: 'aplicacao_sanitaria',
      payload: { itemId: I.itemVermifugo, loteId: I.loteGarrotes, cabecas: 100 },
    });
  });

  it('baixa parcial deixa o lote como parcial com quantas faltam', async () => {
    const { cofre } = await abrir('sanitario');
    fireEvent.change(await screen.findByLabelText('Quantas aplicou hoje?'), { target: { value: '40' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 40 cab' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({ tipo: 'aplicacao_sanitaria', payload: { cabecas: 40 } });
    expect(await screen.findByText('Parcial · faltam 60')).toBeTruthy();
  });

  it('mais cabeças do que faltam trava o botão e não entra na fila', async () => {
    const { cofre } = await abrir('sanitario');
    fireEvent.change(await screen.findByLabelText('Quantas aplicou hoje?'), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: 'No máximo 100 cabeças' }));
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });
});

describe('T-570 · tratos', () => {
  it('dá baixa na operação inteira com a quantidade pela dose', async () => {
    const { cofre } = await abrir('tratos');
    expect(await screen.findByText(/Adubação/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 30 ha' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({
      tipo: 'trato_executado',
      payload: { operacaoId: I.operacao, pastoId: I.pastoIpe, areaFeitaHa: 30, quantidadeKg: 60 },
    });
  });

  it('baixa parcial recalcula a quantidade e mostra planejado × feito', async () => {
    const { cofre } = await abrir('tratos');
    fireEvent.change(await screen.findByLabelText('Área feita'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 10 ha' }));
    const fila = await esperarNaFila(cofre, 1);
    expect(fila[0]).toMatchObject({ payload: { areaFeitaHa: 10, quantidadeKg: 20 } });
    expect(await screen.findByText('Feito: 10 ha')).toBeTruthy();
    expect(screen.getByText('Falta: 20 ha')).toBeTruthy();
  });
});

import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const BATIDA = `/campo/${I.fazenda}/batida`;

describe('T-520 · batida', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('sem informar os sacos o botão diz o que falta', async () => {
    await renderizarNoCampo({ caminho: BATIDA, perfil: 'suplementador', retiros: [I.retiroNorte] });
    expect(await screen.findByRole('button', { name: 'Informe quantos sacos vai fabricar' })).toBeTruthy();
  });

  it('bloqueia a batida quando falta insumo e não grava nada', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: BATIDA, perfil: 'suplementador', retiros: [I.retiroNorte] });
    fireEvent.change(await screen.findByLabelText('Quantos sacos vai fabricar?'), { target: { value: '1000' } });
    const bloqueado = await screen.findByRole('button', {
      name: /^Falta Núcleo, Sal comum para fabricar$|^Falta .* para fabricar$/,
    });
    expect(screen.getByRole('alert').textContent).toContain('Entrada de estoque');
    fireEvent.click(bloqueado);
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('com saldo, registra a batida na fila com a fórmula vigente', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: BATIDA, perfil: 'suplementador', retiros: [I.retiroNorte] });
    fireEvent.change(await screen.findByLabelText('Quantos sacos vai fabricar?'), { target: { value: '10' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar 10 sacos' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.lancamento).toMatchObject({
      tipo: 'batida',
      payload: { suplementoId: I.mineral, formulaVersaoId: I.formulaV2, sacos: 10, extras: [], observacao: null },
    });
  });
});

import { expect } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

export { I, renderizarNoCampo };

export const BASE = `/campo/${I.fazenda}/rebanho`;

export async function esperarTela(titulo: string) {
  await screen.findByRole('heading', { name: titulo, level: 1 });
}

export function preencher(rotulo: string, valor: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
}

export function clicar(nome: string) {
  fireEvent.click(screen.getByRole('button', { name: nome }));
}

export function botao(nome: string) {
  return screen.queryByRole('button', { name: nome });
}

export async function filaDoAparelho(cofre: Awaited<ReturnType<typeof renderizarNoCampo>>['cofre']) {
  await waitFor(async () => {
    expect((await cofre.lerFila(I.fazenda)).length).toBeGreaterThan(0);
  });
  return cofre.lerFila(I.fazenda);
}

import type { CofreDoCampo } from '@central/aplicacao';
import { waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { IDS_DO_CAMPO, renderizarNoCampo, type OpcoesDoCampoDeTeste } from '../../../testes/renderizarNoCampo.tsx';

export const I = IDS_DO_CAMPO;

export function abrir(rota: string, opcoes: Omit<OpcoesDoCampoDeTeste, 'caminho'> = {}) {
  return renderizarNoCampo({ caminho: `/campo/${I.fazenda}/${rota}`, ...opcoes });
}

export async function esperarNaFila(cofre: CofreDoCampo, quantidade: number) {
  await waitFor(async () => {
    expect((await cofre.lerFila(I.fazenda)).length).toBe(quantidade);
  });
  return (await cofre.lerFila(I.fazenda)).map(({ lancamento }) => lancamento);
}

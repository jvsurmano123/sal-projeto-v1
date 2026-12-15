import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const PERIODO_LIDO = '01/09/2026 – 30/11/2026';

describe('D-963 · o PBC não troca o rótulo do período sem reler os números', () => {
  it('escolher outro período mostra Indisponível e o rótulo continua o período lido', async () => {
    abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/pbc');
    const periodo = await screen.findByRole('button', { name: PERIODO_LIDO });

    fireEvent.click(periodo);

    expect(await screen.findByText(/Escolher outro período ainda não está disponível/)).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Período livre' })).toBeNull();
    expect(screen.getByRole('button', { name: PERIODO_LIDO })).toBeTruthy();
  });
});

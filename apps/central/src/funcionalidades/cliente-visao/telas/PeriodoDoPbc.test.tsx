import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const PERIODO_LIDO = '01/09/2026 – 30/11/2026';

describe('D-963 · o PBC mostra o período lido, sem botão morto para trocar', () => {
  it('o período aparece como texto e diz que outros períodos virão numa próxima versão', async () => {
    abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/pbc');

    expect(await screen.findByText(PERIODO_LIDO)).toBeTruthy();
    expect(screen.getByText(/O PBC mostra o período atual; outros períodos virão numa próxima versão\./)).toBeTruthy();
    expect(screen.queryByRole('button', { name: PERIODO_LIDO })).toBeNull();
    expect(screen.queryByText('Indisponível')).toBeNull();
  });
});

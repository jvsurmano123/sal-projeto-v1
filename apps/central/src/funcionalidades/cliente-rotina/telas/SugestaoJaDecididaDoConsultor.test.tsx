import type { CanalDaGestao } from '@central/aplicacao';
import { falha } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

describe('D-1029 · reenvio do consultor numa marca já fechada', () => {
  it('sugestao_ja_decidida vira "já decidida", sem mensagem de erro', async () => {
    const agir = vi.fn<NonNullable<CanalDaGestao['agirNaSugestao']>>(() =>
      Promise.resolve(falha({ codigo: 'recusado', motivo: 'sugestao_ja_decidida' })),
    );
    abrirComoPapel('consultor', `${BASE}/sugestoes`, { canalDaGestao: { agirNaSugestao: agir } });
    fireEvent.click(await screen.findByRole('button', { name: 'Sugerir anular o repetido · S-2' }));
    expect(await screen.findByText(/já tinha sido decidida/)).toBeTruthy();
    expect(screen.queryByText(/O servidor recusou/)).toBeNull();
    expect(agir).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { level: 2, name: 'Sugestões de correção' })).toBeTruthy();
  });

  it('outra recusa continua aparecendo como erro', async () => {
    abrirComoPapel('consultor', `${BASE}/sugestoes`, {
      canalDaGestao: { agirNaSugestao: () => Promise.resolve(falha({ codigo: 'recusado', motivo: 'outra_coisa' })) },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Sugerir anular o repetido · S-2' }));
    expect(await screen.findByText('O servidor recusou: confira os campos.')).toBeTruthy();
    expect(screen.queryByText(/já tinha sido decidida/)).toBeNull();
  });
});

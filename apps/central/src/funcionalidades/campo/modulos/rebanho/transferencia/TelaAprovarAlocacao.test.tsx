import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../../testes/renderizarNoCampo.tsx';

const EVENTO = '01900000-0000-7000-9000-0000000000aa';

function pacoteComPedido(
  capatazes: ReadonlyArray<{ readonly usuarioId: string; readonly retiros: ReadonlyArray<string> }> = [],
) {
  return pacoteDoCampoDeTeste({
    versoes: {},
    capatazes,
    eventos: [
      {
        id: EVENTO,
        tipo: 'transferencia',
        diaFato: HOJE_NO_CAMPO,
        registradoEm: '2026-12-03T12:00:00.000Z',
        autorId: '00000000-0000-4000-8018-000000000099',
        situacao: 'aguardando_aprovacao',
        payload: {
          loteId: I.loteGarrotes,
          destinos: [
            {
              pastoId: I.pastoIpe,
              juntarComLoteId: null,
              novoNome: 'Garrotes novos',
              linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
            },
          ],
        },
      },
    ],
  });
}

describe('T-543 · aprovar e alocar a transferência', () => {
  it('o admin vê o gado chegando e abre a alocação com a soma fechando', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'admin',
      pacote: pacoteComPedido(),
      online: true,
    });

    expect(await screen.findByRole('heading', { name: 'Gado chegando' })).toBeTruthy();
    expect(await screen.findByText('Garrotes · 100 cab')).toBeTruthy();
    fireEvent.click(await screen.findByText('Aprovar e alocar'));
    expect(await screen.findByText('Em quais pastos vão ficar?')).toBeTruthy();
    expect(screen.getByLabelText('Cabeças').hasAttribute('disabled')).toBe(false);
  });

  it('D-967 · o capataz do retiro de destino recebe o pedido', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'capataz',
      pacote: pacoteComPedido([{ usuarioId: I.usuario, retiros: [I.retiroNorte] }]),
      online: true,
    });

    expect(await screen.findByRole('heading', { name: 'Gado chegando' })).toBeTruthy();
    expect(await screen.findByText('Aprovar e alocar')).toBeTruthy();
  });

  it('D-967 · admin não recebe antes dos dois dias quando há capataz no destino', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'admin',
      pacote: pacoteComPedido([{ usuarioId: I.usuario, retiros: [I.retiroNorte] }]),
      online: true,
    });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
    expect(screen.queryByText('Aprovar e alocar')).toBeNull();
  });

  it('quem não aprova vê a explicação e não a lista', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'capataz',
      pacote: pacoteComPedido(),
      online: true,
    });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
    expect(screen.queryByText('Aprovar e alocar')).toBeNull();
  });
});

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../../testes/renderizarNoCampo.tsx';
import { motivoDaRecusa } from './apoioDaAprovacao.ts';

const EVENTO = '01900000-0000-7000-9000-0000000000aa';
const CAPATAZ_DO_DESTINO = '00000000-0000-4000-8018-000000000088';
const DONO: UsuarioParaAutorizar = {
  id: '00000000-0000-4000-8018-000000000077',
  vinculos: [{ papel: 'dono_cliente', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

function pacoteComPedido(
  capatazes: ReadonlyArray<{ readonly usuarioId: string; readonly retiros: ReadonlyArray<string> }> = [],
  opcoes: { readonly sincronizadoEm?: string } = {},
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
        ...(opcoes.sincronizadoEm === undefined ? {} : { sincronizadoEm: opcoes.sincronizadoEm }),
        autorId: '00000000-0000-4000-8018-000000000099',
        situacao: 'aguardando_aprovacao',
        payload: {
          loteId: I.loteGarrotes,
          destinos: [
            {
              pastoId: I.pastoSul,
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

const CAPATAZES_NO_DESTINO = [{ usuarioId: CAPATAZ_DO_DESTINO, retiros: [I.retiroSul] }];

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
      usuario: usuarioDoCampo('capataz', [I.retiroSul]),
      pacote: pacoteComPedido([{ usuarioId: I.usuario, retiros: [I.retiroSul] }]),
      online: true,
    });

    expect(await screen.findByRole('heading', { name: 'Gado chegando' })).toBeTruthy();
    expect(await screen.findByText('Aprovar e alocar')).toBeTruthy();
  });

  it('D-967 · o gerente recebe depois dos dois dias contados pela hora do servidor', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'gerente',
      pacote: pacoteComPedido(CAPATAZES_NO_DESTINO, { sincronizadoEm: '2026-12-01T09:00:00.000Z' }),
      online: true,
    });

    expect(await screen.findByRole('heading', { name: 'Gado chegando' })).toBeTruthy();
    expect(await screen.findByText('Aprovar e alocar')).toBeTruthy();
  });

  it('mostra o motivo que o servidor devolveu quando a decisão é recusada', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'gerente',
      pacote: pacoteComPedido(CAPATAZES_NO_DESTINO, { sincronizadoEm: '2026-12-01T09:00:00.000Z' }),
      online: true,
      erroDaDecisao: 'transferencia_antes_dos_dois_dias',
    });

    fireEvent.click(await screen.findByRole('button', { name: /Aprovar e alocar/ }));
    expect(await screen.findByText('Em quais pastos vão ficar?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Aprovar e alocar/ }));
    expect(await screen.findByText(/Ainda não passaram dois dias/)).toBeTruthy();
  });

  it('D-967 · o dono recebe depois dos dois dias contados pela hora do servidor', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'admin',
      usuario: DONO,
      pacote: pacoteComPedido(CAPATAZES_NO_DESTINO, { sincronizadoEm: '2026-12-01T09:00:00.000Z' }),
      online: true,
    });

    expect(await screen.findByRole('heading', { name: 'Gado chegando' })).toBeTruthy();
    expect(await screen.findByText('Aprovar e alocar')).toBeTruthy();
  });

  it('D-967 · o gerente recebe na hora quando o retiro de destino não tem capataz', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'gerente',
      pacote: pacoteComPedido(),
      online: true,
    });

    expect(await screen.findByRole('heading', { name: 'Gado chegando' })).toBeTruthy();
    expect(await screen.findByText('Aprovar e alocar')).toBeTruthy();
  });

  it('D-967 · o dono recebe na hora quando o retiro de destino não tem capataz', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'admin',
      usuario: DONO,
      pacote: pacoteComPedido(),
      online: true,
    });

    expect(await screen.findByRole('heading', { name: 'Gado chegando' })).toBeTruthy();
    expect(await screen.findByText('Aprovar e alocar')).toBeTruthy();
  });

  it('D-969 · D-1013 · admin não recebe antes dos dois dias quando há capataz no destino', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'admin',
      pacote: pacoteComPedido(CAPATAZES_NO_DESTINO, { sincronizadoEm: '2026-12-02T11:00:00.000Z' }),
      online: true,
    });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
    expect(screen.queryByText('Aprovar e alocar')).toBeNull();
  });

  it('D-967 · sem a hora do servidor, quem não é o capataz do destino não recebe', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'gerente',
      pacote: pacoteComPedido(CAPATAZES_NO_DESTINO),
      online: true,
    });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
    expect(screen.queryByText('Aprovar e alocar')).toBeNull();
  });

  it('D-967 · o vaqueiro vê a explicação e não a lista', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/rebanho/transferencias`,
      perfil: 'vaqueiro',
      pacote: pacoteComPedido(CAPATAZES_NO_DESTINO),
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

describe('T-543 · o motivo da recusa vem do servidor', () => {
  it('mostra a espera de dois dias em vez do aviso genérico', () => {
    expect(motivoDaRecusa('transferencia_antes_dos_dois_dias')).toContain('dois dias');
  });

  it('mantém o aviso genérico quando o código não é conhecido', () => {
    expect(motivoDaRecusa('sem_conexao')).toBeNull();
  });
});

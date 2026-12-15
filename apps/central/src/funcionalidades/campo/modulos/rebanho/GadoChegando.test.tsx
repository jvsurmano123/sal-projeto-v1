import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PerfilDaFazenda, UsuarioParaAutorizar } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const CAPATAZ_DO_DESTINO = [{ usuarioId: I.usuario, retiros: [I.retiroSul] }];
const OUTRO_CAPATAZ_NO_DESTINO = [{ usuarioId: '00000000-0000-4000-8018-000000000088', retiros: [I.retiroSul] }];
const SINCRONIZADO_HA_POUCO = '2026-12-03T12:00:00.000Z';
const DONO: UsuarioParaAutorizar = {
  id: '00000000-0000-4000-8018-000000000077',
  vinculos: [{ papel: 'dono_cliente', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

function pacoteComPedido(
  capatazes: ReadonlyArray<{ readonly usuarioId: string; readonly retiros: ReadonlyArray<string> }>,
) {
  const pacote = pacoteDoCampoDeTeste({
    versoes: {},
    capatazes,
    eventos: [
      {
        id: '01900000-0000-7000-9000-0000000000ab',
        tipo: 'transferencia',
        diaFato: HOJE_NO_CAMPO,
        registradoEm: SINCRONIZADO_HA_POUCO,
        sincronizadoEm: SINCRONIZADO_HA_POUCO,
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
  return { ...pacote, geradoEm: '2026-12-03T18:00:00.000Z' };
}

type Abertura = {
  readonly perfil: PerfilDaFazenda;
  readonly usuario?: UsuarioParaAutorizar;
  readonly capatazes?: ReadonlyArray<{ readonly usuarioId: string; readonly retiros: ReadonlyArray<string> }>;
  readonly caminho?: string;
};

function abrir({ perfil, usuario, capatazes = CAPATAZ_DO_DESTINO, caminho = 'rebanho' }: Abertura) {
  return renderizarNoCampo({
    caminho: `/campo/${I.fazenda}/${caminho}`,
    perfil,
    usuario: usuario ?? usuarioDoCampo(perfil, [I.retiroNorte]),
    pacote: pacoteComPedido(capatazes),
    online: true,
  });
}

describe('T-540 · C4 · D-967 · o link "Gado chegando" segue quem recebe', () => {
  it('o capataz do retiro de destino vê o link e chega à T-543', async () => {
    await abrir({ perfil: 'capataz', usuario: usuarioDoCampo('capataz', [I.retiroSul]) });
    const link = await screen.findByRole('link', { name: /Gado chegando/ });
    expect(link.getAttribute('href')).toBe(`/campo/${I.fazenda}/rebanho/transferencias`);
    expect(link.textContent).toContain('1 para aprovar');
  });

  it('o capataz de outro retiro não vê o link', async () => {
    await abrir({ perfil: 'capataz' });
    expect(await screen.findByText('O que aconteceu?')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Gado chegando/ })).toBeNull();
  });

  it('D-969 · o gerente não vê o link antes dos dois dias', async () => {
    await abrir({ perfil: 'gerente' });
    expect(await screen.findByText('O que aconteceu?')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Gado chegando/ })).toBeNull();
  });

  it('D-991 · sem capataz no destino, o gerente vê o link na hora', async () => {
    await abrir({ perfil: 'gerente', capatazes: [] });
    expect(await screen.findByRole('link', { name: /Gado chegando/ })).toBeTruthy();
  });
});

describe('T-543 · C4 · a tela não abre para quem não recebe', () => {
  it.each(['vaqueiro', 'suplementador', 'leitura'] as const)('o %s vê "Sem permissão"', async (perfil) => {
    await abrir({ perfil, capatazes: [], caminho: 'rebanho/transferencias' });
    expect(await screen.findByText('Sem permissão')).toBeTruthy();
    expect(screen.queryByText('Aprovar e alocar')).toBeNull();
  });

  it('o capataz de outro retiro, com o destino tendo capataz, vê "Sem permissão"', async () => {
    await abrir({ perfil: 'capataz', capatazes: OUTRO_CAPATAZ_NO_DESTINO, caminho: 'rebanho/transferencias' });
    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });

  it('D-969 · o dono, antes dos dois dias pela hora do servidor, vê "Sem permissão"', async () => {
    await abrir({
      perfil: 'admin',
      usuario: DONO,
      capatazes: OUTRO_CAPATAZ_NO_DESTINO,
      caminho: 'rebanho/transferencias',
    });
    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });
});

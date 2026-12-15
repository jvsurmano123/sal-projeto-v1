import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cabecasDoLote } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { BASE, esperarTela, I, renderizarNoCampo } from './auxiliaresDoRebanhoTeste.tsx';

function pacoteComGadoACaminho(cabecas = 100) {
  return pacoteDoCampoDeTeste({
    versoes: {},
    capatazes: [{ usuarioId: '00000000-0000-4000-8018-000000000088', retiros: [I.retiroSul] }],
    eventos: [
      {
        id: '01900000-0000-7000-9000-0000000000c2',
        tipo: 'transferencia',
        diaFato: HOJE_NO_CAMPO,
        registradoEm: '2026-12-03T12:00:00.000Z',
        autorId: '00000000-0000-4000-8018-000000000099',
        situacao: 'aguardando_aprovacao',
        payload: {
          loteId: I.loteGarrotes,
          destinos: [
            {
              pastoId: I.pastoSul,
              juntarComLoteId: null,
              novoNome: 'Garrotes do Sul',
              linhas: [{ composicaoId: I.linhaGarrotes, cabecas }],
            },
          ],
        },
      },
    ],
  });
}

describe('T-540 · C4 · D-967 · o lote a caminho nas duas pontas', () => {
  it('na origem, o lote sai da lista e da contagem do retiro e aparece "a caminho do retiro Sul"', async () => {
    const pacote = pacoteComGadoACaminho();
    const garrotes = pacote.lotes.find(({ id }) => id === I.loteGarrotes);
    const ficam = pacote.lotes.filter(
      ({ id, pastoId, ativo }) => ativo && id !== I.loteGarrotes && pastoId !== I.pastoSul,
    );
    const cabecas = ficam.reduce((soma, lote) => soma + cabecasDoLote(lote), 0);
    await renderizarNoCampo({
      caminho: BASE,
      perfil: 'capataz',
      usuario: usuarioDoCampo('capataz', [I.retiroNorte]),
      pacote,
    });
    await esperarTela('Rebanho');
    expect(document.body.textContent).toContain(
      `${cabecas.toLocaleString('pt-BR')} cab em ${String(ficam.length)} lotes`,
    );
    expect(screen.getByRole('region', { name: 'Lotes do retiro' }).textContent).not.toContain(garrotes?.nome ?? '?');
    const aCaminho = screen.getByRole('region', { name: 'Gado a caminho' });
    expect(aCaminho.textContent).toContain('a caminho do retiro Retiro Sul');
    expect(within(aCaminho).getAllByText('A caminho')).toHaveLength(2);
  });

  it('no destino, o lote aparece "vindo do retiro Norte" sem contar nos pastos', async () => {
    await renderizarNoCampo({
      caminho: BASE,
      perfil: 'capataz',
      usuario: usuarioDoCampo('capataz', [I.retiroSul]),
      pacote: pacoteComGadoACaminho(),
    });
    await esperarTela('Rebanho');
    const aCaminho = screen.getByRole('region', { name: 'Gado a caminho' });
    expect(aCaminho.textContent).toContain('100 cab · vindo do retiro Retiro Norte');
    expect(screen.getByRole('region', { name: 'Lotes do retiro' }).textContent).not.toContain('100 cab');
  });

  it('na transferência parcial, o que fica no lote continua contando na origem', async () => {
    const pacote = pacoteComGadoACaminho(40);
    const noRetiro = pacote.lotes.filter(({ ativo, pastoId }) => ativo && pastoId !== I.pastoSul);
    const cabecas = noRetiro.reduce((soma, lote) => soma + cabecasDoLote(lote), 0);
    await renderizarNoCampo({
      caminho: BASE,
      perfil: 'capataz',
      usuario: usuarioDoCampo('capataz', [I.retiroNorte]),
      pacote,
    });
    await esperarTela('Rebanho');
    expect(document.body.textContent).toContain(
      `${(cabecas - 40).toLocaleString('pt-BR')} cab em ${String(noRetiro.length)} lotes`,
    );
    expect(screen.getByRole('region', { name: 'Gado a caminho' }).textContent).toContain(
      '40 cab · a caminho do retiro Retiro Sul · 60 cab ficam aguardando',
    );
  });
});

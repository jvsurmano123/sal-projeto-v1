import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { abrir, esperarNaFila, I } from './apoio.ts';

afterEach(cleanup);

const PLANEJADA_BURITI = {
  id: '00000000-0000-4000-8953-000000000011',
  pastoId: I.pastoBuriti,
  inicio: '2026-12-01',
  fim: '2027-01-31',
  motivo: 'vedacao',
};

const PLANEJADA_IPE = {
  id: '00000000-0000-4000-8953-000000000012',
  pastoId: I.pastoIpe,
  inicio: '2026-11-20',
  fim: '2027-02-28',
  motivo: 'reforma',
};

function pacoteComPlanejadas() {
  return pacoteDoCampoDeTeste({
    versoes: {},
    vedacoesPlanejadas: [PLANEJADA_BURITI, PLANEJADA_IPE],
    vedacoes: [
      { pastoId: I.pastoIpe, inicio: '2026-11-22', fim: '2027-02-28', motivo: 'reforma', realizadoEm: '2026-11-22' },
    ],
  });
}

describe('D-953 · vedado hoje no campo (T-552)', () => {
  it('mostra o planejado ao lado do realizado em cada pasto', async () => {
    await abrir('pasto/vedacao', { perfil: 'capataz', pacote: pacoteComPlanejadas() });
    const buriti = await screen.findByRole('region', { name: 'Vedação de Buriti' });
    expect(buriti.textContent).toContain('01/12/2026 a 31/01/2027');
    expect(buriti.textContent).toContain('Ainda não vedado');
    const ipe = screen.getByRole('region', { name: 'Vedação de Ipê' });
    expect(ipe.textContent).toContain('20/11/2026 a 28/02/2027');
    expect(ipe.textContent).toContain('Vedado em 22/11');
    expect(within(ipe).queryByRole('button', { name: 'Vedado hoje' })).toBeNull();
  });

  it.each(['capataz', 'gerente'] as const)(
    'o %s toca em "Vedado hoje" e o lançamento entra na fila',
    async (perfil) => {
      const { cofre } = await abrir('pasto/vedacao', { perfil, pacote: pacoteComPlanejadas() });
      const buriti = await screen.findByRole('region', { name: 'Vedação de Buriti' });
      fireEvent.click(within(buriti).getByRole('button', { name: 'Vedado hoje' }));
      const fila = await esperarNaFila(cofre, 1);
      expect(fila[0]).toMatchObject({
        tipo: 'vedacao',
        diaFato: '2026-12-03',
        payload: {
          pastoId: I.pastoBuriti,
          inicio: '2026-12-03',
          fim: '2027-01-31',
          motivo: 'vedacao',
          realizado: true,
        },
      });
    },
  );

  it('o vaqueiro só lê o planejado e o realizado', async () => {
    await abrir('pasto/vedacao', { perfil: 'vaqueiro', pacote: pacoteComPlanejadas() });
    expect(await screen.findByRole('region', { name: 'Vedação de Buriti' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Vedado hoje' })).toBeNull();
  });

  it('sem vedação planejada, a tela diz que não há o que confirmar', async () => {
    await abrir('pasto/vedacao', { perfil: 'capataz' });
    expect(await screen.findByText(/Nenhuma vedação planejada/)).toBeTruthy();
  });
});

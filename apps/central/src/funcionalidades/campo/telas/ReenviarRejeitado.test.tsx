import type { CofreDoCampo } from '@central/aplicacao';
import { VERSAO_DA_REGRA_DO_CAMPO, VERSAO_DO_PAYLOAD_DO_CAMPO, type FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../testes/renderizarNoCampo.tsx';

const REJEITADO = '01900000-0000-7000-9000-0000000000ab';

const COMPRA: Extract<FatoDoCampo, { tipo: 'compra' }> = {
  tipo: 'compra',
  payload: {
    loteId: null,
    novoNome: 'Garrotes comprados',
    pastoId: I.pastoIpe,
    linhas: [
      {
        categoriaId: I.garrote,
        sexo: 'macho',
        era: '2026-01-01',
        racaId: null,
        racaFazendaId: null,
        cabecas: 10,
        pesoMedioKg: null,
      },
    ],
    gta: null,
  },
};

function pacoteComRejeicao(motivo: string) {
  return pacoteDoCampoDeTeste({
    versoes: {},
    eventos: [
      {
        id: REJEITADO,
        tipo: 'compra',
        diaFato: HOJE_NO_CAMPO,
        registradoEm: '2026-12-03T14:00:00.000Z',
        autorId: I.usuario,
        situacao: 'rejeitado',
        motivo,
        payload: { ...COMPRA.payload },
      },
    ],
  });
}

async function compraRejeitada(cofre: CofreDoCampo) {
  await cofre.enfileirar({
    fazendaId: I.fazenda,
    autorId: I.usuario,
    hoje: HOJE_NO_CAMPO,
    decisao: 'pode_com_aprovacao',
    situacao: 'rejeitado',
    erro: null,
    enviadoEm: '2026-12-03T14:05:00.000Z',
    lancamento: {
      id: REJEITADO,
      fazendaId: I.fazenda,
      diaFato: HOJE_NO_CAMPO,
      registradoEm: '2026-12-03T14:00:00.000Z',
      payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO,
      regraVersao: VERSAO_DA_REGRA_DO_CAMPO,
      versoesConhecidas: {},
      ...COMPRA,
    },
  });
}

describe('T-592 · C4 · D-970 · a recusa do aprovador volta com o motivo e vira nova versão', () => {
  it('a pendência rejeitada mostra o motivo e oferece corrigir e reenviar', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/pendencias`,
      perfil: 'gerente',
      pacote: pacoteComRejeicao('Sem GTA'),
    });
    await compraRejeitada(cofre);
    expect(await screen.findByText('Quem aprova recusou: Sem GTA')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Corrigir e reenviar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Descartar' })).toBeTruthy();
  });

  it('corrigir a compra rejeitada gera um lançamento novo ligado à recusada, com a GTA', async () => {
    const { cofre } = await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/pendencias`,
      perfil: 'gerente',
      pacote: pacoteComRejeicao('Sem GTA'),
    });
    await compraRejeitada(cofre);
    fireEvent.click(await screen.findByRole('link', { name: 'Corrigir e reenviar' }));
    expect(await screen.findByText('Sem GTA')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('GTA'), { target: { value: 'MT-123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    await waitFor(async () => {
      const fila = await cofre.lerFila(I.fazenda);
      expect(fila).toHaveLength(1);
      expect(fila[0]?.lancamento.id).not.toBe(REJEITADO);
      expect(fila[0]?.lancamento).toMatchObject({ corrigeEventoId: REJEITADO, payload: { gta: 'MT-123' } });
      expect(fila[0]?.situacao).toBe('aguardando_envio');
    });
  });
});

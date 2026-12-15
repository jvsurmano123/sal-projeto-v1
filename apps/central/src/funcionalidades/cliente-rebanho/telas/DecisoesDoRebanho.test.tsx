import type {
  DadosDosHistoricosDaTelaDeRebanho,
  EventoDoRebanhoDaTelaDeRebanho,
  LoteDaTelaDeRebanho,
} from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';
import { TEXTO_DO_AVISO_DO_LOTE, TITULO_DO_AVISO_DO_LOTE } from './TelaDoLote.tsx';
import { TITULO_DO_AVISO_DO_HISTORICO } from './TelaHistoricos.tsx';

const BASE = '/fazendas/fazenda-exemplo';

const LOTE: LoteDaTelaDeRebanho = {
  id: 'L-01',
  nome: 'Lote 01',
  retiro: 'Sede',
  pasto: 'P1',
  composicao: 'Vaca',
  categoria: 'Vaca',
  criadoEm: '2026-12-01',
  cabecas: 10,
  ua: 10,
  uaEstimada: 'nao',
  pesoKg: null,
  pesagemEm: null,
  suplemento: null,
  metaGramas: null,
  situacao: 'enviado',
};

function evento(
  id: string,
  envio: EventoDoRebanhoDaTelaDeRebanho['envio'],
  acao: EventoDoRebanhoDaTelaDeRebanho['acao'],
) {
  return {
    id,
    mes: '2026-12',
    dia: `0${id.slice(-1)}/12`,
    tipo: 'morte' as const,
    lote: `L-0${id.slice(-1)}`,
    detalhe: 'Morte',
    quantidade: 1,
    pasto: 'P1',
    registradoPor: 'Carlos',
    envio,
    acao,
  };
}

const HISTORICO: DadosDosHistoricosDaTelaDeRebanho = {
  periodo: '01/12/2026 – 03/12/2026',
  nascimentosMacho: 0,
  nascimentosFemea: 0,
  mesesComNascimento: 1,
  maiorMes: { rotulo: '—', nascimentos: 0 },
  mortesNoPeriodo: 3,
  percentualDeMortes: '1% do rebanho',
  contagemDeAjustes: 0,
  contagemDeTransferencias: 0,
  meses: [{ id: '2026-12', rotulo: 'dezembro 2026', eventos: 3, nascimentos: 0, mortes: 3 }],
  eventos: [
    evento('00000000-0000-4000-8000-000000000001', 'com-problema', 'decidir-revisao'),
    evento('00000000-0000-4000-8000-000000000002', 'enviado', null),
    evento('00000000-0000-4000-8000-000000000003', 'reversao-pendente', null),
  ],
};

function pagina() {
  return {
    ...paginaDoClienteDeExemplo,
    rebanho: {
      ...paginaDoClienteDeExemplo.rebanho,
      detalhesDeLote: () =>
        Promise.resolve(
          sucesso({
            origem: 'real' as const,
            conteudo: {
              lotes: [LOTE],
              detalhes: [
                {
                  loteId: 'L-01',
                  descricao: 'Lote de vacas',
                  indicadores: [],
                  composicao: [],
                  naoClassificadas: 0,
                  aviso: null,
                  cochos: [],
                  gmd: [],
                  linhaDoTempo: [],
                },
              ],
            },
          }),
        ),
      historicos: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: HISTORICO })),
    },
  };
}

describe('Lote 2 · comandos do rebanho no PC seguem quem lança e quem decide (D-040, D-207)', () => {
  it('T-211 · o detalhe do lote explica que a fazenda lança e não oferece transferir, morte nem pesagem', async () => {
    abrirComoPapel('consultor', `${BASE}/lotes/L-01`, { flags: CENTRAL_COMPLETA, paginaDoCliente: pagina() });
    const aviso = await screen.findByRole('note', { name: TITULO_DO_AVISO_DO_LOTE });
    expect(aviso.textContent).toContain(TEXTO_DO_AVISO_DO_LOTE);
    expect(screen.queryByText('Indisponível')).toBeNull();
    expect(screen.queryByRole('button', { name: /Transferir|Registrar morte|Lançar pesagem/ })).toBeNull();
  });

  it('T-215 · só o evento em revisão oferece aceitar e descartar; o aceito e o aguardando ficam sem botão', async () => {
    abrirComoPapel('consultor', `${BASE}/historicos-do-rebanho`, {
      flags: CENTRAL_COMPLETA,
      paginaDoCliente: pagina(),
      canalDaGestao: { decidirLancamento: () => Promise.resolve(sucesso(null)) },
    });
    expect(await screen.findByRole('note', { name: TITULO_DO_AVISO_DO_HISTORICO })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Aceitar o evento em revisão/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^Descartar o evento em revisão/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Aceitar o evento em revisão de 01/12 · L-01' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reverter/ })).toBeNull();
  });

  it('T-215 · descartar decide pelo decidir-lancamento com o id real do evento e relê o histórico', async () => {
    const decidirLancamento = vi.fn(() => Promise.resolve(sucesso(null)));
    abrirComoPapel('consultor', `${BASE}/historicos-do-rebanho`, {
      flags: CENTRAL_COMPLETA,
      paginaDoCliente: pagina(),
      canalDaGestao: { decidirLancamento },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar o evento em revisão de 01/12 · L-01' }));
    await waitFor(() => {
      expect(decidirLancamento).toHaveBeenCalledWith(
        expect.objectContaining({
          id: '00000000-0000-4000-8000-000000000001',
          comando: { fazendaId: 'fazenda-exemplo', decisao: 'rejeitado', motivo: null },
        }),
      );
    });
    expect(await screen.findByText('Gravado.')).toBeTruthy();
  });
});

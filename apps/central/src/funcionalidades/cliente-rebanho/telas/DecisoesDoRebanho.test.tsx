import type { DadosDosHistoricosDaTelaDeRebanho, EventoDoRebanhoDaTelaDeRebanho } from '@central/aplicacao';
import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { criarLeitorDeVinculosEmMemoria } from '@central/aplicacao/testes';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA, CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';
import { TITULO_DO_AVISO_DO_HISTORICO } from './TelaHistoricos.tsx';

const BASE = '/fazendas/fazenda-exemplo';

function evento(
  id: string,
  envio: EventoDoRebanhoDaTelaDeRebanho['envio'],
  acao: EventoDoRebanhoDaTelaDeRebanho['acao'],
  autorId = 'usuario-capataz',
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
    autorId,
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
      historicos: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: HISTORICO })),
    },
  };
}

describe('T-215 · históricos do rebanho: só o evento em revisão se decide pelo PC (D-206, D-207)', () => {
  it('T-215 · só o evento em revisão oferece aceitar e descartar; o aceito e o aguardando ficam sem botão', async () => {
    abrirComoPapel('consultor', `${BASE}/historicos-do-rebanho`, {
      flags: CENTRAL_COMPLETA,
      paginaDoCliente: pagina(),
      canalDaGestao: { decidirLancamento: () => Promise.resolve(sucesso(null)) },
    });
    expect(await screen.findByRole('note', { name: TITULO_DO_AVISO_DO_HISTORICO })).toBeTruthy();
    expect(await screen.findAllByRole('button', { name: /^Aceitar o evento em revisão/ })).toHaveLength(1);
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

function comoPessoa(usuario: Omit<UsuarioParaAutorizar, 'id'>) {
  return criarLeitorDeVinculosEmMemoria({
    [CONSULTOR_DE_TESTE.usuarioId]: { id: CONSULTOR_DE_TESTE.usuarioId, ...usuario },
  });
}

function abrirHistorico(cenario: Parameters<typeof abrirComoPapel>[2] = {}, conteudo = HISTORICO) {
  abrirComoPapel('consultor', `${BASE}/historicos-do-rebanho`, {
    flags: CENTRAL_COMPLETA,
    paginaDoCliente: {
      ...paginaDoClienteDeExemplo,
      rebanho: {
        ...paginaDoClienteDeExemplo.rebanho,
        historicos: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo })),
      },
    },
    canalDaGestao: { decidirLancamento: () => Promise.resolve(sucesso(null)) },
    ...cenario,
  });
}

const ACEITAR = /^Aceitar o evento em revisão/;

describe('T-215 · os botões de decidir aparecem só para quem decide (conferirRevisaoDoLancamento, D-207)', () => {
  it('o admin da fazenda decide', async () => {
    abrirHistorico({
      vinculos: comoPessoa({
        equipeMaxima: [],
        vinculos: [{ papel: 'usuario_fazenda', fazendaId: 'fazenda-exemplo', perfil: 'admin', retiros: [] }],
      }),
    });
    expect(await screen.findAllByRole('button', { name: ACEITAR })).toHaveLength(1);
  });

  it('o consultor secundário decide', async () => {
    abrirHistorico({
      vinculos: comoPessoa({
        equipeMaxima: ['consultor'],
        vinculos: [{ papel: 'consultor_secundario', fazendaId: 'fazenda-exemplo' }],
      }),
    });
    expect(await screen.findAllByRole('button', { name: ACEITAR })).toHaveLength(1);
  });

  it.each([
    ['gestor de região', ['gestor'] as const],
    ['diretoria', ['diretoria'] as const],
  ])('%s vê só o rótulo, sem aceitar nem descartar', async (_perfil, equipeMaxima) => {
    abrirHistorico({ vinculos: comoPessoa({ equipeMaxima: [...equipeMaxima], vinculos: [] }) });
    expect(await screen.findByText('Decide o admin da fazenda ou o consultor')).toBeTruthy();
    expect(screen.getByText('Com problema')).toBeTruthy();
    expect(screen.queryByRole('button', { name: ACEITAR })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Descartar o evento em revisão/ })).toBeNull();
  });

  it('o consultor não decide o evento que ele mesmo lançou', async () => {
    abrirHistorico(
      {},
      {
        ...HISTORICO,
        eventos: [
          evento(
            '00000000-0000-4000-8000-000000000001',
            'com-problema',
            'decidir-revisao',
            CONSULTOR_DE_TESTE.usuarioId,
          ),
        ],
      },
    );
    expect(await screen.findByText('Decide o admin da fazenda ou o consultor')).toBeTruthy();
    expect(screen.queryByRole('button', { name: ACEITAR })).toBeNull();
  });
});

import { autorNaFazendaDaPessoa, type FazendaDaPessoa } from '@central/aplicacao';
import { excecoesDaLinha } from '@central/contratos';
import {
  decidirPedido,
  excecoesParaAutorizar,
  TIPOS_DO_PEDIDO,
  type PedidoDeAprovacao,
  type PerfilDaFazenda,
  type TipoDoPedido,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { fazendasDosVinculos } from '../../../plataforma/supabase/leitorDasFazendasDaPessoaSupabase.ts';
import { porQueNaoDecide } from '../porQueNaoDecide.ts';

const EU = ADMIN_DA_FAZENDA_DE_TESTE.usuarioId;
const FAZENDA = 'f1';
const DESLIGADO = 'A permissão de aprovar está desligada para você nesta fazenda.';

function pedido(tipo: TipoDoPedido, solicitanteId = 'capataz'): PedidoDeAprovacao {
  return {
    id: `pedido-${tipo}-${solicitanteId}`,
    fazendaId: FAZENDA,
    versao: 1,
    tipo,
    titulo: `Pedido de ${tipo} de ${solicitanteId}`,
    detalhe: 'Lote T-03',
    solicitanteId,
    solicitadoEm: '2026-12-01T12:00:00Z',
    situacao: 'pendente',
    motivo: null,
    decididoPor: null,
    decididoEm: null,
  };
}

function fazendaLidaDoBanco(perfil: PerfilDaFazenda, excecoes: unknown): FazendaDaPessoa {
  const [fazenda] = fazendasDosVinculos(
    [
      {
        papel_vinculo: 'usuario_fazenda',
        fazenda: { id: FAZENDA, nome: 'Serra Dourada', ativa: true, cliente: { nome: 'Agropecuária' } },
      },
    ],
    [{ fazenda_id: FAZENDA, perfil, excecoes }],
  );
  if (fazenda === undefined) throw new Error('fazenda não lida');
  return fazenda;
}

function abrirAprovacoes(fazenda: FazendaDaPessoa, pedidos: ReadonlyArray<PedidoDeAprovacao>) {
  return abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho: '/fazenda/f1/aprovacoes',
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: EU } },
    fazendasDaPessoa: [fazenda],
    gestao: {
      autor: autorNaFazendaDaPessoa(EU, fazenda),
      pedidos,
      equipe: [],
      nomes: [{ usuarioId: 'capataz', nome: 'Zé Carlos', papel: 'capataz' }],
      retiros: [],
    },
  });
}

function autorDoServidor(perfil: PerfilDaFazenda, excecoes: unknown): UsuarioParaAutorizar {
  const vinculo = {
    papel: 'usuario_fazenda' as const,
    fazendaId: FAZENDA,
    perfil,
    retiros: [],
    excecoes: excecoesParaAutorizar(excecoesDaLinha(excecoes)),
  };
  return { id: EU, equipeMaxima: [], vinculos: [vinculo] };
}

const DESLIGA_APROVAR = [{ permissao: 'aprovar', estado: 'desliga' }];
const LIGA_APROVAR = [{ permissao: 'aprovar', estado: 'liga' }];

describe('T-403 · D-716 · D-963 · o botão de decidir segue as exceções', () => {
  it('o gerente com aprovar desligado não vê o botão de transferência nem de ajuste de estoque', async () => {
    abrirAprovacoes(fazendaLidaDoBanco('gerente', DESLIGA_APROVAR), [
      pedido('transferencia'),
      pedido('ajuste_estoque'),
    ]);
    expect(await screen.findAllByText(DESLIGADO)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Aprovar' })).toBeNull();
  });

  it('o gerente sem exceção decide a transferência', async () => {
    abrirAprovacoes(fazendaLidaDoBanco('gerente', []), [pedido('transferencia')]);
    expect(await screen.findByRole('button', { name: 'Aprovar' })).toBeTruthy();
  });

  it('o gerente sem exceção vê o abate sem poder decidir, com o motivo certo', async () => {
    abrirAprovacoes(fazendaLidaDoBanco('gerente', []), [pedido('abate')]);
    expect(await screen.findByText('Só o admin ou o dono decide compra, venda e abate.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Aprovar' })).toBeNull();
  });

  it('D-1014 · o gerente com aprovar ligado vê o botão de compra, venda e abate', async () => {
    abrirAprovacoes(fazendaLidaDoBanco('gerente', LIGA_APROVAR), [pedido('compra_venda'), pedido('abate')]);
    expect(await screen.findAllByRole('button', { name: 'Aprovar' })).toHaveLength(2);
  });

  it('C4 · ninguém vê o botão para o próprio pedido, nem com aprovar ligado', async () => {
    abrirAprovacoes(fazendaLidaDoBanco('gerente', LIGA_APROVAR), [pedido('abate', EU)]);
    expect(await screen.findByText('Você fez este pedido: outra pessoa precisa decidir.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Aprovar' })).toBeNull();
  });

  const PERFIS: ReadonlyArray<PerfilDaFazenda> = [
    'admin',
    'gerente',
    'capataz',
    'vaqueiro',
    'suplementador',
    'leitura',
  ];
  const EXCECOES: ReadonlyArray<unknown> = [[], DESLIGA_APROVAR, LIGA_APROVAR];
  const CASOS = PERFIS.flatMap((perfil) =>
    EXCECOES.flatMap((excecoes) => TIPOS_DO_PEDIDO.map((tipo) => ({ perfil, excecoes, tipo }))),
  );

  it.each(CASOS)('ENG-114 · a tela e o servidor concordam: $perfil, $excecoes, $tipo', ({ perfil, excecoes, tipo }) => {
    const fazenda = fazendaLidaDoBanco(perfil, excecoes);
    const atual = pedido(tipo);
    const servidor = decidirPedido(
      atual,
      { tipo: 'aprovar' },
      { autor: autorDoServidor(perfil, excecoes), agora: '2026-12-02T12:00:00Z' },
    );
    expect(porQueNaoDecide({ origem: 'pedido', pedido: atual }, EU, fazenda) === null).toBe(servidor.ok);
  });
});

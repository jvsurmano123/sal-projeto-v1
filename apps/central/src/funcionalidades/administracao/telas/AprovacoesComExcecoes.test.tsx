import { autorNaFazendaDaPessoa, type FazendaDaPessoa } from '@central/aplicacao';
import { excecoesDaLinha } from '@central/contratos';
import {
  decidirPedido,
  excecoesParaAutorizar,
  permissoesDoDono,
  permissoesEfetivas,
  TIPOS_DO_PEDIDO,
  type PedidoDeAprovacao,
  type PerfilDaFazenda,
  type TipoDoPedido,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { porQueNaoDecide } from '../porQueNaoDecide.ts';

const EU = ADMIN_DA_FAZENDA_DE_TESTE.usuarioId;
const FAZENDA = 'f1';
const FECHADA = 'As aprovações não estão liberadas para você';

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

type Dono = 'sem_dono' | 'tambem_dono';

const SERRA = { fazendaId: FAZENDA, nome: 'Serra Dourada', clienteNome: 'Agropecuária' };

function fazendaLidaDoBanco(perfil: PerfilDaFazenda, excecoes: unknown, dono: Dono = 'sem_dono'): FazendaDaPessoa {
  const lidas = excecoesDaLinha(excecoes);
  const base = { ...SERRA, perfil, excecoes: excecoesParaAutorizar(lidas) };
  return dono === 'tambem_dono'
    ? { ...base, papel: 'dono_cliente', permissoes: permissoesDoDono(lidas) }
    : { ...base, papel: perfil, permissoes: permissoesEfetivas(perfil, lidas) };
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

function autorDoServidor(perfil: PerfilDaFazenda, excecoes: unknown, dono: Dono): UsuarioParaAutorizar {
  const vinculo = {
    papel: 'usuario_fazenda' as const,
    fazendaId: FAZENDA,
    perfil,
    retiros: [],
    excecoes: excecoesParaAutorizar(excecoesDaLinha(excecoes)),
  };
  const vinculos =
    dono === 'tambem_dono' ? [vinculo, { papel: 'dono_cliente' as const, fazendaId: FAZENDA }] : [vinculo];
  return { id: EU, equipeMaxima: [], vinculos };
}

const DESLIGA_APROVAR = [{ permissao: 'aprovar', estado: 'desliga' }];
const LIGA_APROVAR = [{ permissao: 'aprovar', estado: 'liga' }];

describe('T-403 · D-716 · D-963 · o botão de decidir segue as exceções', () => {
  it('D-1043 · o gerente com aprovar desligado não abre a área nem vê o botão', async () => {
    abrirAprovacoes(fazendaLidaDoBanco('gerente', DESLIGA_APROVAR), [
      pedido('transferencia'),
      pedido('ajuste_estoque'),
    ]);
    expect(await screen.findByRole('heading', { name: FECHADA })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Aprovar' })).toBeNull();
  });

  it('B4.1 · o admin que também é dono, com aprovar desligado, não abre a área nem vê o botão', async () => {
    abrirAprovacoes(fazendaLidaDoBanco('admin', DESLIGA_APROVAR, 'tambem_dono'), [pedido('abate')]);
    expect(await screen.findByRole('heading', { name: FECHADA })).toBeTruthy();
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
  const CASOS = (['sem_dono', 'tambem_dono'] as const).flatMap((dono) =>
    PERFIS.flatMap((perfil) =>
      EXCECOES.flatMap((excecoes) => TIPOS_DO_PEDIDO.map((tipo) => ({ dono, perfil, excecoes, tipo }))),
    ),
  );

  it.each(CASOS)(
    'ENG-114 · a tela e o servidor concordam: $dono, $perfil, $excecoes, $tipo',
    ({ dono, perfil, excecoes, tipo }) => {
      const fazenda = fazendaLidaDoBanco(perfil, excecoes, dono);
      const atual = pedido(tipo);
      const servidor = decidirPedido(
        atual,
        { tipo: 'aprovar' },
        { autor: autorDoServidor(perfil, excecoes, dono), agora: '2026-12-02T12:00:00Z' },
      );
      expect(porQueNaoDecide({ origem: 'pedido', pedido: atual }, EU, fazenda) === null).toBe(servidor.ok);
    },
  );
});

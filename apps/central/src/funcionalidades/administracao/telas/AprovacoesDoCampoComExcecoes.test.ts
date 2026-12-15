import type { FazendaDaPessoa } from '@central/aplicacao';
import { excecoesDaLinha } from '@central/contratos';
import {
  conferirDecisaoDoLancamento,
  excecoesParaAutorizar,
  paraInstante,
  permissoesEfetivas,
  PERMISSOES_DA_FAZENDA,
  type FatoDoCampo,
  type PedidoDeAprovacao,
  type PerfilDaFazenda,
  type TipoDoPedido,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { porQueNaoDecide } from '../porQueNaoDecide.ts';

const EU = 'quem-decide';
const QUEM_LANCOU = 'quem-lancou';
const AGORA = paraInstante(Date.parse('2026-12-03T12:00:00.000Z'));
const DESLIGADO = 'A permissão de aprovar está desligada para você nesta fazenda.';

type Dono = 'sem_dono' | 'tambem_dono';
type TipoNoCampo = Extract<TipoDoPedido, 'compra_venda' | 'abate' | 'ajuste_estoque'>;

const LINHAS = [{ composicaoId: I.linhaGarrotes, cabecas: 10 }];

const FATOS: Readonly<Record<'compra' | 'venda' | 'abate' | 'estoque_ajuste', FatoDoCampo>> = {
  compra: {
    tipo: 'compra',
    payload: {
      loteId: null,
      novoNome: 'Novo lote',
      pastoId: I.pastoSul,
      linhas: [
        {
          categoriaId: I.garrote,
          sexo: 'macho',
          era: '2026-01',
          racaId: null,
          racaFazendaId: null,
          cabecas: 10,
          pesoMedioKg: null,
        },
      ],
      gta: null,
    },
  },
  venda: { tipo: 'venda', payload: { loteId: I.loteGarrotes, linhas: LINHAS, pesoVivoKg: null, gta: null } },
  abate: {
    tipo: 'abate',
    payload: { loteId: I.loteGarrotes, linhas: LINHAS, pesoVivoKg: 500, pesoCarcacaKg: 250, gta: null },
  },
  estoque_ajuste: {
    tipo: 'estoque_ajuste',
    payload: { insumoId: I.sal, quilosContados: 10, saldoNaContagem: 8, motivo: 'contagem' },
  },
};

const PEDIDO_DO_FATO: Readonly<Record<keyof typeof FATOS, TipoNoCampo>> = {
  compra: 'compra_venda',
  venda: 'compra_venda',
  abate: 'abate',
  estoque_ajuste: 'ajuste_estoque',
};

function itemDoCampo(tipo: TipoNoCampo, solicitanteId = QUEM_LANCOU) {
  const pedido: PedidoDeAprovacao = {
    id: `lancamento-${tipo}`,
    fazendaId: I.fazenda,
    versao: 1,
    tipo,
    titulo: tipo,
    detalhe: 'Lote T-03',
    solicitanteId,
    solicitadoEm: '2026-12-01T12:00:00Z',
    situacao: 'pendente',
    motivo: null,
    decididoPor: null,
    decididoEm: null,
  };
  return { origem: 'campo' as const, pedido };
}

function fazendaLidaDoBanco(perfil: PerfilDaFazenda, excecoes: unknown, dono: Dono): FazendaDaPessoa {
  const lidas = excecoesDaLinha(excecoes);
  const base = { fazendaId: I.fazenda, nome: 'Serra Dourada', clienteNome: 'Agropecuária', perfil };
  const comExcecoes = { ...base, excecoes: excecoesParaAutorizar(lidas) };
  return dono === 'tambem_dono'
    ? { ...comExcecoes, papel: 'dono_cliente', permissoes: PERMISSOES_DA_FAZENDA }
    : { ...comExcecoes, papel: perfil, permissoes: permissoesEfetivas(perfil, lidas) };
}

function autorDoServidor(perfil: PerfilDaFazenda, excecoes: unknown, dono: Dono): UsuarioParaAutorizar {
  const vinculo = {
    papel: 'usuario_fazenda' as const,
    fazendaId: I.fazenda,
    perfil,
    retiros: [I.retiroNorte],
    excecoes: excecoesParaAutorizar(excecoesDaLinha(excecoes)),
  };
  const vinculos =
    dono === 'tambem_dono' ? [vinculo, { papel: 'dono_cliente' as const, fazendaId: I.fazenda }] : [vinculo];
  return { id: EU, equipeMaxima: [], vinculos };
}

function servidorDecide(fato: keyof typeof FATOS, usuario: UsuarioParaAutorizar, autorId = QUEM_LANCOU): boolean {
  return conferirDecisaoDoLancamento({
    usuario,
    fazendaId: I.fazenda,
    pacote: pacoteDoCampoDeTeste(),
    lancamento: lancamentoDeTeste(FATOS[fato]),
    autorId,
    gravadoEm: AGORA,
    agora: AGORA,
  }).ok;
}

const DESLIGA_APROVAR = [{ permissao: 'aprovar', estado: 'desliga' }];
const LIGA_APROVAR = [{ permissao: 'aprovar', estado: 'liga' }];
const PERFIS: ReadonlyArray<PerfilDaFazenda> = ['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'];
const EXCECOES: ReadonlyArray<unknown> = [[], DESLIGA_APROVAR, LIGA_APROVAR];
const FATOS_DO_CAMPO = ['compra', 'venda', 'abate', 'estoque_ajuste'] as const;
const CASOS = (['sem_dono', 'tambem_dono'] as const).flatMap((dono) =>
  PERFIS.flatMap((perfil) =>
    EXCECOES.flatMap((excecoes) => FATOS_DO_CAMPO.map((fato) => ({ dono, perfil, excecoes, fato }))),
  ),
);

describe('T-403 · C4 · B4.1 · a exceção aprovar vale para os lançamentos do campo', () => {
  it('o admin com aprovar desligado não decide a compra do campo, mesmo sendo dono', () => {
    const fazenda = fazendaLidaDoBanco('admin', DESLIGA_APROVAR, 'tambem_dono');
    expect(porQueNaoDecide(itemDoCampo('compra_venda'), EU, fazenda)).toBe(DESLIGADO);
  });

  it('D-1014 · o gerente com aprovar ligado decide compra, venda e abate do campo', () => {
    const fazenda = fazendaLidaDoBanco('gerente', LIGA_APROVAR, 'sem_dono');
    expect(porQueNaoDecide(itemDoCampo('compra_venda'), EU, fazenda)).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('abate'), EU, fazenda)).toBeNull();
  });

  it('ninguém decide o próprio lançamento, nem com aprovar ligado', () => {
    const fazenda = fazendaLidaDoBanco('gerente', LIGA_APROVAR, 'tambem_dono');
    expect(porQueNaoDecide(itemDoCampo('abate', EU), EU, fazenda)).toBe(
      'Você lançou este item: outra pessoa precisa decidir.',
    );
    expect(servidorDecide('abate', autorDoServidor('gerente', LIGA_APROVAR, 'tambem_dono'), EU)).toBe(false);
  });

  it.each(CASOS)(
    'ENG-114 · a tela e o servidor concordam: $dono, $perfil, $excecoes, $fato',
    ({ dono, perfil, excecoes, fato }) => {
      const naTela = porQueNaoDecide(itemDoCampo(PEDIDO_DO_FATO[fato]), EU, fazendaLidaDoBanco(perfil, excecoes, dono));
      expect(naTela === null).toBe(servidorDecide(fato, autorDoServidor(perfil, excecoes, dono)));
    },
  );
});

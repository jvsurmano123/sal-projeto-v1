import { describe, expect, it } from 'vitest';
import { conferirDecisaoDoLancamento, conferirQuemDecideOLancamento } from './aprovacaoDoLancamento.ts';
import type { TipoDecididoPeloDono } from './aprovacaoDoLancamento.ts';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '../testes/index.ts';
import { paraInstante } from '../compartilhado/datas.ts';
import type { ExcecoesDoUsuario, PerfilDaFazenda, UsuarioParaAutorizar } from '../index.ts';

const AUTOR = 'quem-lancou';
const PERFIS: ReadonlyArray<PerfilDaFazenda> = ['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'];
const TIPOS: ReadonlyArray<TipoDecididoPeloDono> = ['compra', 'venda', 'abate', 'estoque_ajuste'];

const DECIDE_SEM_EXCECAO: Readonly<Record<PerfilDaFazenda, Readonly<Record<TipoDecididoPeloDono, string>>>> = {
  admin: { compra: 'ok', venda: 'ok', abate: 'ok', estoque_ajuste: 'ok' },
  gerente: {
    compra: 'compra_venda_abate_so_admin_ou_dono',
    venda: 'compra_venda_abate_so_admin_ou_dono',
    abate: 'compra_venda_abate_so_admin_ou_dono',
    estoque_ajuste: 'ok',
  },
  capataz: {
    compra: 'compra_venda_abate_so_admin_ou_dono',
    venda: 'compra_venda_abate_so_admin_ou_dono',
    abate: 'compra_venda_abate_so_admin_ou_dono',
    estoque_ajuste: 'ajuste_de_estoque_so_gerente_ou_dono',
  },
  vaqueiro: {
    compra: 'compra_venda_abate_so_admin_ou_dono',
    venda: 'compra_venda_abate_so_admin_ou_dono',
    abate: 'compra_venda_abate_so_admin_ou_dono',
    estoque_ajuste: 'ajuste_de_estoque_so_gerente_ou_dono',
  },
  suplementador: {
    compra: 'compra_venda_abate_so_admin_ou_dono',
    venda: 'compra_venda_abate_so_admin_ou_dono',
    abate: 'compra_venda_abate_so_admin_ou_dono',
    estoque_ajuste: 'ajuste_de_estoque_so_gerente_ou_dono',
  },
  leitura: {
    compra: 'compra_venda_abate_so_admin_ou_dono',
    venda: 'compra_venda_abate_so_admin_ou_dono',
    abate: 'compra_venda_abate_so_admin_ou_dono',
    estoque_ajuste: 'ajuste_de_estoque_so_gerente_ou_dono',
  },
};

function pessoa(
  perfil: PerfilDaFazenda,
  excecoes?: ExcecoesDoUsuario,
  dono: 'dono' | 'sem_dono' = 'sem_dono',
): UsuarioParaAutorizar {
  const base = usuarioDoCampo(perfil, [I.retiroNorte], excecoes);
  return dono === 'dono'
    ? { ...base, vinculos: [...base.vinculos, { papel: 'dono_cliente', fazendaId: I.fazenda }] }
    : base;
}

function codigo(usuario: UsuarioParaAutorizar, tipo: TipoDecididoPeloDono, autorId = AUTOR): string {
  const conferido = conferirQuemDecideOLancamento({ usuario, fazendaId: I.fazenda, tipo, autorId });
  return conferido.ok ? 'ok' : conferido.erro.codigo;
}

const CASOS = PERFIS.flatMap((perfil) => TIPOS.map((tipo) => ({ perfil, tipo })));

describe('C4 · D-055 · D-970 · D-971 · quem decide compra, venda, abate e ajuste do campo', () => {
  it.each(CASOS)('sem exceção: $perfil decide $tipo conforme a matriz', ({ perfil, tipo }) => {
    expect(codigo(pessoa(perfil), tipo)).toBe(DECIDE_SEM_EXCECAO[perfil][tipo]);
  });

  it.each(CASOS)('o dono decide $tipo mesmo com o perfil $perfil', ({ perfil, tipo }) => {
    expect(codigo(pessoa(perfil, undefined, 'dono'), tipo)).toBe('ok');
  });

  it.each(CASOS)('B4.1 · com aprovar desligado, $perfil não decide $tipo', ({ perfil, tipo }) => {
    expect(codigo(pessoa(perfil, { aprovar: 'desliga' }), tipo)).toBe('acao_desligada_para_o_usuario');
  });

  it.each(CASOS)('B4.1 · o desligado vence o vínculo de dono: $perfil, $tipo', ({ perfil, tipo }) => {
    expect(codigo(pessoa(perfil, { aprovar: 'desliga' }, 'dono'), tipo)).toBe('acao_desligada_para_o_usuario');
  });

  it.each(CASOS)('D-1014 · com aprovar ligado, $perfil decide $tipo', ({ perfil, tipo }) => {
    expect(codigo(pessoa(perfil, { aprovar: 'liga' }), tipo)).toBe('ok');
  });

  it.each(TIPOS)('ninguém decide o próprio lançamento de %s, nem com aprovar ligado', (tipo) => {
    expect(codigo(pessoa('admin', { aprovar: 'liga' }, 'dono'), tipo, I.usuario)).toBe(
      'nao_pode_decidir_o_proprio_lancamento',
    );
  });

  it('a decisão do servidor usa a mesma regra, com a exceção', () => {
    const agora = paraInstante(Date.parse('2026-12-03T12:00:00.000Z'));
    const lancamento = lancamentoDeTeste({
      tipo: 'estoque_ajuste',
      payload: { insumoId: I.sal, quilosContados: 10, saldoNaContagem: 8, motivo: 'contagem' },
    });
    const decidir = (usuario: UsuarioParaAutorizar) => {
      const conferido = conferirDecisaoDoLancamento({
        usuario,
        fazendaId: I.fazenda,
        pacote: pacoteDoCampoDeTeste(),
        lancamento,
        autorId: AUTOR,
        gravadoEm: agora,
        agora,
      });
      return conferido.ok ? 'ok' : conferido.erro.codigo;
    };
    expect(decidir(pessoa('gerente', { aprovar: 'desliga' }))).toBe('acao_desligada_para_o_usuario');
    expect(decidir(pessoa('capataz', { aprovar: 'liga' }))).toBe('ok');
    expect(decidir(pessoa('capataz'))).toBe('ajuste_de_estoque_so_gerente_ou_dono');
  });
});

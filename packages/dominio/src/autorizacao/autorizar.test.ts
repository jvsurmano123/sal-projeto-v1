import { describe, expect, it } from 'vitest';
import {
  autorizar,
  type AcaoNaFazenda,
  type ExcecoesDoUsuario,
  type PapelDaMaxima,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
  type VinculoComAFazenda,
} from './autorizar.ts';

const FAZENDA_BOA_VISTA = { id: 'fazenda-boa-vista' };
const FAZENDA_SANTA_RITA = { id: 'fazenda-santa-rita' };
const RETIRO_NORTE = 'retiro-norte';
const RETIRO_SUL = 'retiro-sul';

const VER_A_FAZENDA: AcaoNaFazenda = { tipo: 'ver_a_fazenda' };

function lancarDistribuicaoNo(retiroId: string): AcaoNaFazenda {
  return { tipo: 'lancar_distribuicao', retiroId };
}

function usuarioCom(...vinculos: ReadonlyArray<VinculoComAFazenda>): UsuarioParaAutorizar {
  return { id: 'usuario-1', vinculos, equipeMaxima: [] };
}

function daFazenda(perfil: PerfilDaFazenda, retiros: ReadonlyArray<string> = []): UsuarioParaAutorizar {
  return usuarioCom({ papel: 'usuario_fazenda', fazendaId: FAZENDA_BOA_VISTA.id, perfil, retiros });
}

function daMaxima(papel: PapelDaMaxima): UsuarioParaAutorizar {
  return usuarioCom({ papel, fazendaId: FAZENDA_BOA_VISTA.id });
}

const DONO_DO_CLIENTE = usuarioCom({ papel: 'dono_cliente', fazendaId: FAZENDA_BOA_VISTA.id });

describe('D-058 · cocho/sal (distribuição): quem pode lançar pela matriz padrão da fazenda', () => {
  it.each([
    ['dono/admin', 'admin'],
    ['gerente', 'gerente'],
    ['suplementador', 'suplementador'],
  ] as const)('%s lança distribuição em qualquer retiro da fazenda', (_nome, perfil) => {
    expect(autorizar(daFazenda(perfil), lancarDistribuicaoNo(RETIRO_SUL), FAZENDA_BOA_VISTA).ok).toBe(true);
  });

  it('capataz lança distribuição no retiro dele', () => {
    expect(
      autorizar(daFazenda('capataz', [RETIRO_NORTE]), lancarDistribuicaoNo(RETIRO_NORTE), FAZENDA_BOA_VISTA).ok,
    ).toBe(true);
  });

  it.each([
    ['vaqueiro', 'vaqueiro'],
    ['só leitura', 'leitura'],
  ] as const)('%s não lança distribuição', (_nome, perfil) => {
    expect(autorizar(daFazenda(perfil), lancarDistribuicaoNo(RETIRO_NORTE), FAZENDA_BOA_VISTA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'lancar_distribuicao', fazendaId: FAZENDA_BOA_VISTA.id },
    });
  });

  it('o dono do cliente lança distribuição como dono/admin em cada fazenda do cliente (D-348)', () => {
    expect(autorizar(DONO_DO_CLIENTE, lancarDistribuicaoNo(RETIRO_SUL), FAZENDA_BOA_VISTA).ok).toBe(true);
  });

  it('a autorização devolve o vínculo que permitiu a ação, para a auditoria', () => {
    const gerente = daFazenda('gerente');

    expect(autorizar(gerente, lancarDistribuicaoNo(RETIRO_SUL), FAZENDA_BOA_VISTA)).toEqual({
      ok: true,
      valor: { decisao: 'pode', vinculo: gerente.vinculos[0] },
    });
  });
});

describe('D-057 · o capataz continua limitado aos retiros dele', () => {
  it('capataz do Retiro Norte não lança em cocho do Retiro Sul', () => {
    expect(
      autorizar(daFazenda('capataz', [RETIRO_NORTE]), lancarDistribuicaoNo(RETIRO_SUL), FAZENDA_BOA_VISTA),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'retiro_fora_do_escopo',
        acao: 'lancar_distribuicao',
        fazendaId: FAZENDA_BOA_VISTA.id,
        retiroId: RETIRO_SUL,
      },
    });
  });

  it('capataz de dois retiros lança nos dois', () => {
    const capataz = daFazenda('capataz', [RETIRO_NORTE, RETIRO_SUL]);

    expect(autorizar(capataz, lancarDistribuicaoNo(RETIRO_NORTE), FAZENDA_BOA_VISTA).ok).toBe(true);
    expect(autorizar(capataz, lancarDistribuicaoNo(RETIRO_SUL), FAZENDA_BOA_VISTA).ok).toBe(true);
  });

  it('capataz sem retiro nenhum não lança em retiro algum (falha fechada)', () => {
    expect(autorizar(daFazenda('capataz', []), lancarDistribuicaoNo(RETIRO_NORTE), FAZENDA_BOA_VISTA).ok).toBe(false);
  });

  it('capataz vê a fazenda mesmo sem retiro: o limite de retiro vale para lançar', () => {
    expect(autorizar(daFazenda('capataz', []), VER_A_FAZENDA, FAZENDA_BOA_VISTA).ok).toBe(true);
  });
});

describe('D-050 · D-318 · equipe Máxima: vê a fazenda do vínculo e não lança distribuição', () => {
  const PAPEIS_DA_MAXIMA: ReadonlyArray<PapelDaMaxima> = [
    'consultor_responsavel',
    'consultor_secundario',
    'gestor_regiao',
    'diretoria',
    'diretoria_tecnica',
  ];

  it.each(PAPEIS_DA_MAXIMA)('%s vê a fazenda em que tem vínculo', (papel) => {
    expect(autorizar(daMaxima(papel), VER_A_FAZENDA, FAZENDA_BOA_VISTA).ok).toBe(true);
  });

  it.each(PAPEIS_DA_MAXIMA)('%s não lança distribuição: isso é da fazenda (D-318 não inclui o cocho)', (papel) => {
    expect(autorizar(daMaxima(papel), lancarDistribuicaoNo(RETIRO_NORTE), FAZENDA_BOA_VISTA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'lancar_distribuicao', fazendaId: FAZENDA_BOA_VISTA.id },
    });
  });

  it('o consultor vê só a fazenda da carteira dele, não a de outro cliente', () => {
    expect(autorizar(daMaxima('consultor_responsavel'), VER_A_FAZENDA, FAZENDA_SANTA_RITA).ok).toBe(false);
  });
});

describe('D-714 · D-715 · ADR 0009 · escopo por vínculo explícito', () => {
  const TODOS_OS_VINCULOS: ReadonlyArray<readonly [string, UsuarioParaAutorizar]> = [
    ['dono/admin', daFazenda('admin')],
    ['gerente', daFazenda('gerente')],
    ['capataz', daFazenda('capataz', [RETIRO_NORTE])],
    ['vaqueiro', daFazenda('vaqueiro')],
    ['suplementador', daFazenda('suplementador')],
    ['só leitura', daFazenda('leitura')],
    ['dono do cliente', DONO_DO_CLIENTE],
    ['consultor responsável', daMaxima('consultor_responsavel')],
    ['consultor secundário', daMaxima('consultor_secundario')],
    ['gestor da região', daMaxima('gestor_regiao')],
    ['diretoria', daMaxima('diretoria')],
    ['diretoria técnica', daMaxima('diretoria_tecnica')],
  ];

  it.each(TODOS_OS_VINCULOS)('%s vê a fazenda do próprio vínculo', (_nome, usuario) => {
    expect(autorizar(usuario, VER_A_FAZENDA, FAZENDA_BOA_VISTA).ok).toBe(true);
  });

  it.each(TODOS_OS_VINCULOS)('%s sem vínculo com outra fazenda é recusado em qualquer ação', (_nome, usuario) => {
    for (const acao of [VER_A_FAZENDA, lancarDistribuicaoNo(RETIRO_NORTE)]) {
      expect(autorizar(usuario, acao, FAZENDA_SANTA_RITA)).toEqual({
        ok: false,
        erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: acao.tipo, fazendaId: FAZENDA_SANTA_RITA.id },
      });
    }
  });

  it('usuário sem vínculo nenhum é recusado', () => {
    expect(autorizar(usuarioCom(), VER_A_FAZENDA, FAZENDA_BOA_VISTA).ok).toBe(false);
  });

  it('o vínculo de uma fazenda não vale para outra: suplementador da Boa Vista não lança na Santa Rita', () => {
    expect(autorizar(daFazenda('suplementador'), lancarDistribuicaoNo(RETIRO_NORTE), FAZENDA_SANTA_RITA).ok).toBe(
      false,
    );
  });

  it('com dois vínculos na mesma fazenda, basta um permitir a ação', () => {
    const consultorQueTambemEhSuplementador = usuarioCom(
      { papel: 'consultor_responsavel', fazendaId: FAZENDA_BOA_VISTA.id },
      { papel: 'usuario_fazenda', fazendaId: FAZENDA_BOA_VISTA.id, perfil: 'suplementador', retiros: [] },
    );

    expect(autorizar(consultorQueTambemEhSuplementador, lancarDistribuicaoNo(RETIRO_SUL), FAZENDA_BOA_VISTA)).toEqual({
      ok: true,
      valor: { decisao: 'pode', vinculo: consultorQueTambemEhSuplementador.vinculos[1] },
    });
  });

  it('capataz de um retiro e gerente na mesma fazenda lança em qualquer retiro pelo vínculo de gerente', () => {
    const usuario = usuarioCom(
      { papel: 'usuario_fazenda', fazendaId: FAZENDA_BOA_VISTA.id, perfil: 'capataz', retiros: [RETIRO_NORTE] },
      { papel: 'usuario_fazenda', fazendaId: FAZENDA_BOA_VISTA.id, perfil: 'gerente', retiros: [] },
    );

    expect(autorizar(usuario, lancarDistribuicaoNo(RETIRO_SUL), FAZENDA_BOA_VISTA).ok).toBe(true);
  });
});

describe('B4.1 · D-716 · D-1037 · a exceção desligada da pessoa vence o vínculo de dono do admin', () => {
  const VER_REAIS: AcaoNaFazenda = { tipo: 'ver_valores_em_reais' };

  function adminDono(excecoes: ExcecoesDoUsuario) {
    return usuarioCom(
      { papel: 'usuario_fazenda', fazendaId: FAZENDA_BOA_VISTA.id, perfil: 'admin', retiros: [], excecoes },
      { papel: 'dono_cliente', fazendaId: FAZENDA_BOA_VISTA.id },
    );
  }

  it('o admin dono sem a exceção vê R$', () => {
    expect(autorizar(adminDono({}), VER_REAIS, FAZENDA_BOA_VISTA).ok).toBe(true);
  });

  it('o admin dono com "ver valores" desligado não vê R$', () => {
    expect(autorizar(adminDono({ ver_valores_em_reais: 'desliga' }), VER_REAIS, FAZENDA_BOA_VISTA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_desligada_para_o_usuario', acao: 'ver_valores_em_reais', fazendaId: FAZENDA_BOA_VISTA.id },
    });
  });

  it('a exceção de R$ não tira do dono as outras ações', () => {
    expect(autorizar(adminDono({ ver_valores_em_reais: 'desliga' }), VER_A_FAZENDA, FAZENDA_BOA_VISTA).ok).toBe(true);
  });

  it.each([
    ['ver o PBC', { tipo: 'ver_pbc_e_entregas' }],
    ['aprovar', { tipo: 'aprovar' }],
    ['lançar distribuição', { tipo: 'lancar_distribuicao', retiroId: RETIRO_NORTE }],
  ] as const)('a exceção desligada de %s também vence o vínculo de dono', (_nome, acao) => {
    expect(autorizar(adminDono({}), acao, FAZENDA_BOA_VISTA).ok).toBe(true);
    expect(autorizar(adminDono({ [acao.tipo]: 'desliga' }), acao, FAZENDA_BOA_VISTA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_desligada_para_o_usuario', acao: acao.tipo, fazendaId: FAZENDA_BOA_VISTA.id },
    });
  });

  it('o sócio dono sem usuário na fazenda e a equipe Máxima continuam vendo R$', () => {
    expect(autorizar(DONO_DO_CLIENTE, VER_REAIS, FAZENDA_BOA_VISTA).ok).toBe(true);
    expect(autorizar(daMaxima('consultor_responsavel'), VER_REAIS, FAZENDA_BOA_VISTA).ok).toBe(true);
  });
});

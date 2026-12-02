import { describe, expect, it } from 'vitest';
import {
  autorizar,
  type AcaoNaFazenda,
  type PapelDaMaxima,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
  type VinculoComAFazenda,
} from './autorizar.ts';
import type { PapelNaEquipeMaxima } from './acessoACentral.ts';

const FAZENDA_BOA_VISTA = { id: 'fazenda-boa-vista' };
const FAZENDA_SANTA_RITA = { id: 'fazenda-santa-rita' };

const JUSTIFICATIVA = 'Solo arenoso: a forrageira rende menos que o padrão da tabela';

const EDITAR_LOTACAO: AcaoNaFazenda = { tipo: 'editar_lotacao' };
const PUBLICAR_LOTACAO: AcaoNaFazenda = { tipo: 'publicar_lotacao' };
const EDITAR_PLANEJAMENTO_FORRAGEIRO: AcaoNaFazenda = { tipo: 'editar_planejamento_forrageiro' };
const PUBLICAR_PLANEJAMENTO_FORRAGEIRO: AcaoNaFazenda = { tipo: 'publicar_planejamento_forrageiro' };
const EDITAR_PAN: AcaoNaFazenda = { tipo: 'editar_pan' };
const PUBLICAR_PAN: AcaoNaFazenda = { tipo: 'publicar_pan' };
const AJUSTAR_PARAMETROS_DO_PASTO: AcaoNaFazenda = {
  tipo: 'ajustar_parametros_do_pasto',
  justificativa: JUSTIFICATIVA,
};
const AJUSTAR_PADRAO_DA_FAZENDA: AcaoNaFazenda = {
  tipo: 'ajustar_padrao_da_fazenda',
  justificativa: JUSTIFICATIVA,
};
const REGISTRAR_VEDACAO: AcaoNaFazenda = { tipo: 'registrar_vedacao' };
const CORRIGIR_CATEGORIA_DO_LOTE: AcaoNaFazenda = { tipo: 'corrigir_categoria_do_lote' };

const ACOES_DO_NUCLEO: ReadonlyArray<AcaoNaFazenda> = [
  EDITAR_LOTACAO,
  PUBLICAR_LOTACAO,
  EDITAR_PLANEJAMENTO_FORRAGEIRO,
  PUBLICAR_PLANEJAMENTO_FORRAGEIRO,
  EDITAR_PAN,
  PUBLICAR_PAN,
  AJUSTAR_PARAMETROS_DO_PASTO,
  AJUSTAR_PADRAO_DA_FAZENDA,
  REGISTRAR_VEDACAO,
  CORRIGIR_CATEGORIA_DO_LOTE,
];

const PUBLICACOES_DO_NUCLEO: ReadonlyArray<AcaoNaFazenda> = [
  PUBLICAR_LOTACAO,
  PUBLICAR_PLANEJAMENTO_FORRAGEIRO,
  PUBLICAR_PAN,
];

function usuarioCom(
  vinculos: ReadonlyArray<VinculoComAFazenda>,
  equipeMaxima: ReadonlyArray<PapelNaEquipeMaxima> = [],
): UsuarioParaAutorizar {
  return { id: 'usuario-1', vinculos, equipeMaxima };
}

function daFazenda(perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return usuarioCom([{ papel: 'usuario_fazenda', fazendaId: FAZENDA_BOA_VISTA.id, perfil, retiros: ['retiro-norte'] }]);
}

function daMaxima(papel: PapelDaMaxima): UsuarioParaAutorizar {
  return usuarioCom([{ papel, fazendaId: FAZENDA_BOA_VISTA.id }]);
}

function naEquipeMaxima(...papeis: ReadonlyArray<PapelNaEquipeMaxima>): UsuarioParaAutorizar {
  return usuarioCom([], papeis);
}

const CONSULTOR_RESPONSAVEL = daMaxima('consultor_responsavel');
const CONSULTOR_SECUNDARIO = daMaxima('consultor_secundario');

describe('D-040 · D-048 · D-066 · D-910 · tabela ator × ação do núcleo', () => {
  const PODE = true;
  const NAO_PODE = false;
  const TABELA: ReadonlyArray<readonly [string, UsuarioParaAutorizar, ReadonlyArray<boolean>]> = [
    ['consultor responsável', CONSULTOR_RESPONSAVEL, [PODE, PODE, PODE, PODE, PODE, PODE, PODE, PODE, PODE, PODE]],
    [
      'consultor secundário (D-339)',
      CONSULTOR_SECUNDARIO,
      [PODE, NAO_PODE, PODE, NAO_PODE, PODE, NAO_PODE, PODE, PODE, PODE, PODE],
    ],
    ['gestor da região (D-050)', daMaxima('gestor_regiao'), Array(10).fill(NAO_PODE)],
    ['diretoria (D-050)', daMaxima('diretoria'), Array(10).fill(NAO_PODE)],
    ['diretoria técnica (D-046)', daMaxima('diretoria_tecnica'), Array(10).fill(NAO_PODE)],
    [
      'dono do cliente (D-040)',
      usuarioCom([{ papel: 'dono_cliente', fazendaId: FAZENDA_BOA_VISTA.id }]),
      Array(10).fill(NAO_PODE),
    ],
    ['dono/admin (D-040, D-910)', daFazenda('admin'), Array(10).fill(NAO_PODE)],
    ['gerente (D-040, D-910)', daFazenda('gerente'), Array(10).fill(NAO_PODE)],
    ['capataz (D-040, D-910)', daFazenda('capataz'), Array(10).fill(NAO_PODE)],
    ['vaqueiro (D-040, D-910)', daFazenda('vaqueiro'), Array(10).fill(NAO_PODE)],
    ['suplementador (D-040, D-910)', daFazenda('suplementador'), Array(10).fill(NAO_PODE)],
    ['só leitura (D-040, D-910)', daFazenda('leitura'), Array(10).fill(NAO_PODE)],
  ];

  const CASOS = TABELA.flatMap(([ator, usuario, esperado]) =>
    ACOES_DO_NUCLEO.map((acao, indice) => ({ ator, tipo: acao.tipo, usuario, acao, pode: esperado[indice] })),
  );

  it.each(CASOS)('$ator · $tipo · pode: $pode', ({ usuario, acao, pode }) => {
    expect(autorizar(usuario, acao, FAZENDA_BOA_VISTA).ok).toBe(pode);
  });
});

describe('D-040 · D-066 · o consultor com vínculo planeja a fazenda da carteira', () => {
  it.each(ACOES_DO_NUCLEO)('consultor responsável faz $tipo e a autorização devolve o vínculo dele', (acao) => {
    expect(autorizar(CONSULTOR_RESPONSAVEL, acao, FAZENDA_BOA_VISTA)).toEqual({
      ok: true,
      valor: { decisao: 'pode', vinculo: CONSULTOR_RESPONSAVEL.vinculos[0] },
    });
  });

  it.each(PUBLICACOES_DO_NUCLEO)('D-339 · consultor secundário edita, mas não faz $tipo', (acao) => {
    expect(autorizar(CONSULTOR_SECUNDARIO, acao, FAZENDA_BOA_VISTA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: acao.tipo, fazendaId: FAZENDA_BOA_VISTA.id },
    });
  });

  it('D-910 · no núcleo o consultor registra a vedação e corrige a categoria do lote importado: a fazenda ainda não usa a Central', () => {
    expect(autorizar(CONSULTOR_RESPONSAVEL, REGISTRAR_VEDACAO, FAZENDA_BOA_VISTA).ok).toBe(true);
    expect(autorizar(CONSULTOR_RESPONSAVEL, CORRIGIR_CATEGORIA_DO_LOTE, FAZENDA_BOA_VISTA).ok).toBe(true);
    expect(autorizar(daFazenda('admin'), REGISTRAR_VEDACAO, FAZENDA_BOA_VISTA).ok).toBe(false);
    expect(autorizar(daFazenda('admin'), CORRIGIR_CATEGORIA_DO_LOTE, FAZENDA_BOA_VISTA).ok).toBe(false);
  });
});

describe('D-050 · o gestor lê e não edita', () => {
  const GESTOR = daMaxima('gestor_regiao');

  it('o gestor vê a fazenda da região', () => {
    expect(autorizar(GESTOR, { tipo: 'ver_a_fazenda' }, FAZENDA_BOA_VISTA).ok).toBe(true);
  });

  it.each(ACOES_DO_NUCLEO)('o gestor é recusado em $tipo com o motivo', (acao) => {
    expect(autorizar(GESTOR, acao, FAZENDA_BOA_VISTA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: acao.tipo, fazendaId: FAZENDA_BOA_VISTA.id },
    });
  });
});

describe('D-066 · D-714 · sem vínculo com a fazenda: recusado com o motivo', () => {
  it.each(ACOES_DO_NUCLEO)('consultor de outra carteira é recusado em $tipo', (acao) => {
    expect(autorizar(CONSULTOR_RESPONSAVEL, acao, FAZENDA_SANTA_RITA)).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: acao.tipo, fazendaId: FAZENDA_SANTA_RITA.id },
    });
  });

  it('a diretoria técnica da equipe Máxima não planeja fazenda sem vínculo com ela', () => {
    expect(autorizar(naEquipeMaxima('diretoria_tecnica'), EDITAR_PAN, FAZENDA_BOA_VISTA)).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: 'editar_pan', fazendaId: FAZENDA_BOA_VISTA.id },
    });
  });
});

describe('D-048 · ajuste local de padrão só com justificativa registrada', () => {
  it.each(['', '   ', '\n\t'])('ajuste dos parâmetros do pasto com justificativa %j é recusado', (justificativa) => {
    expect(
      autorizar(CONSULTOR_RESPONSAVEL, { tipo: 'ajustar_parametros_do_pasto', justificativa }, FAZENDA_BOA_VISTA),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'ajuste_local_sem_justificativa',
        acao: 'ajustar_parametros_do_pasto',
        fazendaId: FAZENDA_BOA_VISTA.id,
      },
    });
  });

  it.each(['', '  '])('ajuste do padrão da fazenda com justificativa %j é recusado', (justificativa) => {
    expect(
      autorizar(CONSULTOR_RESPONSAVEL, { tipo: 'ajustar_padrao_da_fazenda', justificativa }, FAZENDA_BOA_VISTA),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'ajuste_local_sem_justificativa',
        acao: 'ajustar_padrao_da_fazenda',
        fazendaId: FAZENDA_BOA_VISTA.id,
      },
    });
  });

  it('o consultor secundário também precisa justificar o ajuste local', () => {
    expect(
      autorizar(CONSULTOR_SECUNDARIO, { tipo: 'ajustar_parametros_do_pasto', justificativa: '' }, FAZENDA_BOA_VISTA).ok,
    ).toBe(false);
  });

  it('sem vínculo, a recusa é pelo vínculo antes da justificativa', () => {
    expect(
      autorizar(CONSULTOR_RESPONSAVEL, { tipo: 'ajustar_parametros_do_pasto', justificativa: '' }, FAZENDA_SANTA_RITA),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'sem_vinculo_com_a_fazenda',
        acao: 'ajustar_parametros_do_pasto',
        fazendaId: FAZENDA_SANTA_RITA.id,
      },
    });
  });

  it('fora do perfil, a recusa é pelo perfil antes da justificativa', () => {
    expect(
      autorizar(
        daMaxima('gestor_regiao'),
        { tipo: 'ajustar_parametros_do_pasto', justificativa: '' },
        FAZENDA_BOA_VISTA,
      ),
    ).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'ajustar_parametros_do_pasto', fazendaId: FAZENDA_BOA_VISTA.id },
    });
  });
});

describe('D-046 · padrões Máxima: só a diretoria técnica edita e publica', () => {
  const ACOES_NOS_PADROES = [{ tipo: 'editar_padroes_maxima' }, { tipo: 'publicar_padroes_maxima' }] as const;

  it.each(ACOES_NOS_PADROES)('a diretoria técnica faz $tipo sem precisar de vínculo com fazenda', (acao) => {
    expect(autorizar(naEquipeMaxima('diretoria_tecnica'), acao)).toEqual({ ok: true, valor: 'diretoria_tecnica' });
  });

  it.each(ACOES_NOS_PADROES)('quem também é gestor e diretoria técnica faz $tipo pelo papel técnico', (acao) => {
    expect(autorizar(naEquipeMaxima('gestor', 'diretoria_tecnica'), acao)).toEqual({
      ok: true,
      valor: 'diretoria_tecnica',
    });
  });

  it.each(
    ACOES_NOS_PADROES.flatMap((acao) =>
      (['consultor', 'gestor', 'diretoria'] as const).map((papel) => [papel, acao] as const),
    ),
  )('%s só usa os padrões: recusado em %o com o motivo', (papel, acao) => {
    expect(autorizar(naEquipeMaxima(papel), acao)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe', acao: acao.tipo },
    });
  });

  it('quem é só da fazenda, mesmo dono/admin, não edita os padrões Máxima', () => {
    expect(autorizar(daFazenda('admin'), { tipo: 'editar_padroes_maxima' })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_papel_na_equipe', acao: 'editar_padroes_maxima' },
    });
  });

  it('o vínculo de diretoria técnica com uma fazenda não basta: o papel vem da equipe Máxima', () => {
    expect(autorizar(daMaxima('diretoria_tecnica'), { tipo: 'publicar_padroes_maxima' }).ok).toBe(false);
  });
});

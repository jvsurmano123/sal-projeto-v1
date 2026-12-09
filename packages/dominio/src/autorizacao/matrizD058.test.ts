import { describe, expect, it } from 'vitest';
import {
  autorizar,
  type AcaoNaFazenda,
  type ExcecoesDoUsuario,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
} from './autorizar.ts';
import { MATRIZ_PADRAO_DE_PERMISSOES, type TipoDeAcao } from './matrizDePermissoes.ts';

const FAZENDA = { id: 'fazenda-boa-vista' };
const RETIRO_NORTE = 'retiro-norte';

type Decisao = 'pode' | 'pode_com_aprovacao' | 'nao_pode';

function daFazenda(perfil: PerfilDaFazenda, excecoes?: ExcecoesDoUsuario): UsuarioParaAutorizar {
  return {
    id: 'ana',
    vinculos: [
      {
        papel: 'usuario_fazenda',
        fazendaId: FAZENDA.id,
        perfil,
        retiros: [RETIRO_NORTE],
        ...(excecoes === undefined ? {} : { excecoes }),
      },
    ],
    equipeMaxima: [],
  };
}

function decisao(usuario: UsuarioParaAutorizar, acao: AcaoNaFazenda): Decisao {
  const resultado = autorizar(usuario, acao, FAZENDA);
  return resultado.ok ? resultado.valor.decisao : 'nao_pode';
}

const PERFIS: ReadonlyArray<PerfilDaFazenda> = ['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'];

const LINHAS_DA_D058: ReadonlyArray<readonly [string, AcaoNaFazenda, ReadonlyArray<Decisao>]> = [
  [
    'Cocho/sal (distribuição)',
    { tipo: 'lancar_distribuicao', retiroId: RETIRO_NORTE },
    ['pode', 'pode', 'pode', 'nao_pode', 'pode', 'nao_pode'],
  ],
  [
    'Pesagem, nascimento, morte, desmama',
    { tipo: 'lancar_rebanho', retiroId: RETIRO_NORTE },
    ['pode', 'pode', 'pode', 'pode', 'nao_pode', 'nao_pode'],
  ],
  [
    'Avaliação de pasto, chuva',
    { tipo: 'lancar_pasto_e_chuva', retiroId: RETIRO_NORTE },
    ['pode', 'pode', 'pode', 'pode', 'nao_pode', 'nao_pode'],
  ],
  [
    'Baixa sanitária',
    { tipo: 'dar_baixa_sanitaria', retiroId: RETIRO_NORTE },
    ['pode', 'pode', 'pode', 'pode', 'nao_pode', 'nao_pode'],
  ],
  [
    'Baixa de tratos culturais',
    { tipo: 'dar_baixa_de_tratos', retiroId: RETIRO_NORTE },
    ['pode', 'pode', 'pode', 'nao_pode', 'nao_pode', 'nao_pode'],
  ],
  [
    'Transferência entre pastos',
    { tipo: 'transferir_entre_pastos' },
    ['pode', 'pode_com_aprovacao', 'pode_com_aprovacao', 'pode_com_aprovacao', 'nao_pode', 'nao_pode'],
  ],
  [
    'Compra/venda de animais, abate',
    { tipo: 'comprar_vender_ou_abater' },
    ['pode', 'pode_com_aprovacao', 'pode_com_aprovacao', 'nao_pode', 'nao_pode', 'nao_pode'],
  ],
  ['Batida de suplemento', { tipo: 'lancar_batida' }, ['pode', 'pode', 'nao_pode', 'nao_pode', 'pode', 'nao_pode']],
  [
    'Entrada e baixa de insumo',
    { tipo: 'lancar_entrada_e_baixa_de_insumo' },
    ['pode', 'pode', 'nao_pode', 'nao_pode', 'pode', 'nao_pode'],
  ],
  [
    'Ajuste de estoque (inventário)',
    { tipo: 'ajustar_estoque' },
    ['pode', 'pode_com_aprovacao', 'nao_pode', 'nao_pode', 'nao_pode', 'nao_pode'],
  ],
  ['Aprovar', { tipo: 'aprovar' }, ['pode', 'pode', 'nao_pode', 'nao_pode', 'nao_pode', 'nao_pode']],
  ['Ver PBC e entregas', { tipo: 'ver_pbc_e_entregas' }, ['pode', 'pode', 'nao_pode', 'nao_pode', 'nao_pode', 'pode']],
  [
    'Ver valores em R$',
    { tipo: 'ver_valores_em_reais' },
    ['pode', 'pode', 'nao_pode', 'nao_pode', 'nao_pode', 'nao_pode'],
  ],
  [
    'Marcar ações do plano como feitas (sendo o responsável)',
    { tipo: 'marcar_acao_como_feita', responsavelId: 'ana' },
    ['pode', 'pode', 'pode', 'pode', 'pode', 'nao_pode'],
  ],
];

describe('D-058 · cada linha da matriz padrão tem a decisão de cada perfil da fazenda', () => {
  it.each(LINHAS_DA_D058)('%s', (_linha, acao, esperado) => {
    expect(PERFIS.map((perfil) => decisao(daFazenda(perfil), acao))).toEqual(esperado);
  });

  it('o vaqueiro lança pesagem e avaliação de pasto, mas não distribuição nem batida', () => {
    const vaqueiro = daFazenda('vaqueiro');

    expect(decisao(vaqueiro, { tipo: 'lancar_rebanho', retiroId: RETIRO_NORTE })).toBe('pode');
    expect(decisao(vaqueiro, { tipo: 'lancar_pasto_e_chuva', retiroId: RETIRO_NORTE })).toBe('pode');
    expect(decisao(vaqueiro, { tipo: 'lancar_distribuicao', retiroId: RETIRO_NORTE })).toBe('nao_pode');
    expect(decisao(vaqueiro, { tipo: 'lancar_batida' })).toBe('nao_pode');
  });
});

describe('D-055 · a resposta tem três valores: pode, pode com aprovação e não pode', () => {
  it('o gerente fazendo transferência pode, com aprovação do admin', () => {
    expect(autorizar(daFazenda('gerente'), { tipo: 'transferir_entre_pastos' }, FAZENDA)).toMatchObject({
      ok: true,
      valor: { decisao: 'pode_com_aprovacao' },
    });
  });

  it('o gerente ajustando o estoque pode, com aprovação do admin', () => {
    expect(autorizar(daFazenda('gerente'), { tipo: 'ajustar_estoque' }, FAZENDA)).toMatchObject({
      ok: true,
      valor: { decisao: 'pode_com_aprovacao' },
    });
  });

  it('o admin ajustando o estoque pode, sem aprovação', () => {
    expect(autorizar(daFazenda('admin'), { tipo: 'ajustar_estoque' }, FAZENDA)).toMatchObject({
      ok: true,
      valor: { decisao: 'pode' },
    });
  });

  it('não pode é a recusa com o motivo', () => {
    expect(autorizar(daFazenda('suplementador'), { tipo: 'ajustar_estoque' }, FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'ajustar_estoque', fazendaId: FAZENDA.id },
    });
  });
});

describe('D-057 · o capataz lança o campo só nos retiros dele', () => {
  it.each(['lancar_rebanho', 'lancar_pasto_e_chuva', 'dar_baixa_sanitaria', 'dar_baixa_de_tratos'] as const)(
    '%s fora do retiro dele é recusado',
    (tipo) => {
      expect(autorizar(daFazenda('capataz'), { tipo, retiroId: 'retiro-sul' }, FAZENDA)).toEqual({
        ok: false,
        erro: { codigo: 'retiro_fora_do_escopo', acao: tipo, fazendaId: FAZENDA.id, retiroId: 'retiro-sul' },
      });
    },
  );
});

describe('D-716 · D-053 · exceção por usuário liga ou desliga uma ação sem mudar o perfil', () => {
  it('ligar a batida para um capataz deixa ele lançar batida', () => {
    expect(decisao(daFazenda('capataz', { lancar_batida: 'liga' }), { tipo: 'lancar_batida' })).toBe('pode');
  });

  it('desligar a distribuição de um suplementador recusa com o motivo da exceção', () => {
    expect(
      autorizar(
        daFazenda('suplementador', { lancar_distribuicao: 'desliga' }),
        { tipo: 'lancar_distribuicao', retiroId: RETIRO_NORTE },
        FAZENDA,
      ),
    ).toEqual({
      ok: false,
      erro: { codigo: 'acao_desligada_para_o_usuario', acao: 'lancar_distribuicao', fazendaId: FAZENDA.id },
    });
  });

  it('ligar o PBC para um capataz (o admin pode liberar)', () => {
    expect(decisao(daFazenda('capataz', { ver_pbc_e_entregas: 'liga' }), { tipo: 'ver_pbc_e_entregas' })).toBe('pode');
  });

  it('dono do cliente com o ver_pbc desligado no vínculo da fazenda também não vê', () => {
    const donoComExcecao: UsuarioParaAutorizar = {
      id: 'dono',
      vinculos: [
        { papel: 'dono_cliente', fazendaId: FAZENDA.id },
        {
          papel: 'usuario_fazenda',
          fazendaId: FAZENDA.id,
          perfil: 'leitura',
          retiros: [],
          excecoes: { ver_pbc_e_entregas: 'desliga' },
        },
      ],
      equipeMaxima: [],
    };
    expect(decisao(donoComExcecao, { tipo: 'ver_pbc_e_entregas' })).toBe('nao_pode');
  });

  it('a exceção vale só para a ação dela: o resto segue o perfil', () => {
    const capataz = daFazenda('capataz', { lancar_batida: 'liga' });

    expect(decisao(capataz, { tipo: 'ajustar_estoque' })).toBe('nao_pode');
    expect(decisao(capataz, { tipo: 'transferir_entre_pastos' })).toBe('pode_com_aprovacao');
  });
});

describe('D-058 · marcar ações do plano como feitas: nos perfis de campo, só o responsável', () => {
  it.each(['capataz', 'vaqueiro', 'suplementador'] as const)('%s não marca a ação de outra pessoa', (perfil) => {
    expect(autorizar(daFazenda(perfil), { tipo: 'marcar_acao_como_feita', responsavelId: 'carla' }, FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'nao_e_o_responsavel', acao: 'marcar_acao_como_feita', fazendaId: FAZENDA.id },
    });
  });

  it.each(['admin', 'gerente'] as const)('%s marca a ação de qualquer responsável', (perfil) => {
    expect(decisao(daFazenda(perfil), { tipo: 'marcar_acao_como_feita', responsavelId: 'carla' })).toBe('pode');
  });
});

describe('D-054 · valores em R$ dentro da fazenda só para dono/admin e gerente', () => {
  it('o dono do cliente vê R$', () => {
    const dono: UsuarioParaAutorizar = {
      id: 'joao',
      vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA.id }],
      equipeMaxima: [],
    };

    expect(decisao(dono, { tipo: 'ver_valores_em_reais' })).toBe('pode');
  });
});

describe('ENG-222 · a matriz é dado: uma linha por ação', () => {
  it('toda ação da matriz tem uma linha com todos os papéis', () => {
    const tipos: ReadonlyArray<TipoDeAcao> = [
      'lancar_rebanho',
      'lancar_pasto_e_chuva',
      'dar_baixa_sanitaria',
      'dar_baixa_de_tratos',
      'transferir_entre_pastos',
      'comprar_vender_ou_abater',
      'lancar_batida',
      'lancar_entrada_e_baixa_de_insumo',
      'ajustar_estoque',
      'aprovar',
      'ver_pbc_e_entregas',
      'ver_valores_em_reais',
      'marcar_acao_como_feita',
    ];

    for (const tipo of tipos) {
      expect(Object.keys(MATRIZ_PADRAO_DE_PERMISSOES[tipo])).toHaveLength(13);
    }
  });
});

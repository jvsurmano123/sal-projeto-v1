import { describe, expect, it } from 'vitest';
import type { PerfilDaFazenda, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { PapelDaMaxima } from '../autorizacao/matrizDePermissoes.ts';
import { decidirPedido, type PedidoDeAprovacao, type TipoDoPedido } from './aprovacao.ts';
import { excecoesQueValem } from './equipe.ts';
import { excecoesParaAutorizar } from './excecoesParaAutorizar.ts';
import tabela from './paridade/casosDaFilaDoPedido.json' with { type: 'json' };

type Excecao = 'nenhuma' | 'liga' | 'desliga';

type Caso = {
  readonly perfil: string;
  readonly tipo: string;
  readonly excecao: string;
  readonly le: boolean;
  readonly decide: boolean;
  readonly proposito: boolean;
  readonly motivo: string;
  readonly decisao: string;
};

const FAZENDA = 'fazenda-da-paridade';
const AGORA = '2026-12-03T12:00:00.000Z';
const PERFIS_DA_FAZENDA: ReadonlyArray<PerfilDaFazenda> = [
  'admin',
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
];
const PAPEIS_DA_MAXIMA: ReadonlyArray<PapelDaMaxima> = [
  'consultor_responsavel',
  'consultor_secundario',
  'gestor_regiao',
  'diretoria',
  'diretoria_tecnica',
];
const TIPOS: ReadonlyArray<TipoDoPedido> = ['transferencia', 'compra_venda', 'abate', 'ajuste_estoque', 'entrega'];
const EXCECOES_DA_FAZENDA: ReadonlyArray<Excecao> = ['nenhuma', 'liga', 'desliga'];

const CASOS: ReadonlyArray<Caso> = tabela.casos;

function ehPerfilDaFazenda(perfil: string): perfil is PerfilDaFazenda {
  return PERFIS_DA_FAZENDA.some((conhecido) => conhecido === perfil);
}

function ehPapelDaMaxima(perfil: string): perfil is PapelDaMaxima {
  return PAPEIS_DA_MAXIMA.some((conhecido) => conhecido === perfil);
}

function ehTipo(tipo: string): tipo is TipoDoPedido {
  return TIPOS.some((conhecido) => conhecido === tipo);
}

function ehExcecao(excecao: string): excecao is Excecao {
  return EXCECOES_DA_FAZENDA.some((conhecida) => conhecida === excecao);
}

function autorDoCaso(caso: Caso): UsuarioParaAutorizar {
  if (caso.perfil === 'sem_vinculo') return { id: 'sem-vinculo', equipeMaxima: [], vinculos: [] };
  if (caso.perfil === 'dono_cliente') {
    return { id: 'dono', equipeMaxima: [], vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }] };
  }
  if (ehPapelDaMaxima(caso.perfil)) {
    return { id: caso.perfil, equipeMaxima: [], vinculos: [{ papel: caso.perfil, fazendaId: FAZENDA }] };
  }
  if (caso.perfil === 'dono_admin' || caso.perfil === 'socio_admin') {
    const quem = caso.perfil === 'socio_admin' ? 'socio' : 'nao_socio';
    return {
      id: caso.perfil,
      equipeMaxima: [],
      vinculos: [
        {
          papel: 'usuario_fazenda',
          fazendaId: FAZENDA,
          perfil: 'admin',
          retiros: [],
          excecoes: excecoesParaAutorizar(excecoesQueValem([{ permissao: 'aprovar', estado: 'desliga' }], quem)),
        },
        { papel: 'dono_cliente', fazendaId: FAZENDA },
      ],
    };
  }
  if (!ehPerfilDaFazenda(caso.perfil)) throw new Error(`perfil desconhecido na tabela: ${caso.perfil}`);
  if (!ehExcecao(caso.excecao)) throw new Error(`exceção desconhecida na tabela: ${caso.excecao}`);
  return {
    id: caso.perfil,
    equipeMaxima: [],
    vinculos: [
      {
        papel: 'usuario_fazenda',
        fazendaId: FAZENDA,
        perfil: caso.perfil,
        retiros: [],
        excecoes: caso.excecao === 'nenhuma' ? {} : { aprovar: caso.excecao },
      },
    ],
  };
}

function pedidoDoCaso(tipo: TipoDoPedido): PedidoDeAprovacao {
  return {
    id: 'pedido-da-paridade',
    fazendaId: FAZENDA,
    versao: 1,
    tipo,
    titulo: 'Pedido da paridade',
    detalhe: '',
    solicitanteId: 'outra-pessoa',
    solicitadoEm: AGORA,
    situacao: 'pendente',
    motivo: null,
    decididoPor: null,
    decididoEm: null,
  };
}

function decideNoDominio(caso: Caso): boolean {
  if (!ehTipo(caso.tipo)) throw new Error(`tipo desconhecido na tabela: ${caso.tipo}`);
  return decidirPedido(pedidoDoCaso(caso.tipo), { tipo: 'aprovar' }, { autor: autorDoCaso(caso), agora: AGORA }).ok;
}

describe('B5.2.1 · paridade entre ler a fila e decidir o pedido', () => {
  for (const caso of CASOS) {
    it(`${caso.perfil} ${caso.tipo} ${caso.excecao}: ${caso.decide ? 'decide' : 'não decide'}`, () => {
      expect(decideNoDominio(caso)).toBe(caso.decide);
    });
  }

  it('a tabela cobre todo perfil, todo tipo do pedido e toda exceção que existe no vínculo', () => {
    const esperados = [
      ...PERFIS_DA_FAZENDA.flatMap((perfil) =>
        EXCECOES_DA_FAZENDA.flatMap((excecao) => TIPOS.map((tipo) => `${perfil}|${tipo}|${excecao}`)),
      ),
      ...['dono_cliente', ...PAPEIS_DA_MAXIMA, 'sem_vinculo'].flatMap((perfil) =>
        TIPOS.map((tipo) => `${perfil}|${tipo}|nenhuma`),
      ),
      ...['dono_admin', 'socio_admin'].flatMap((perfil) => TIPOS.map((tipo) => `${perfil}|${tipo}|desliga`)),
    ].sort();
    const naTabela = CASOS.map((caso) => `${caso.perfil}|${caso.tipo}|${caso.excecao}`).sort();

    expect(naTabela).toEqual(esperados);
  });

  it('toda linha em que ler é diferente de decidir tem motivo e decisão', () => {
    for (const caso of CASOS) {
      const linha = `${caso.perfil} ${caso.tipo} ${caso.excecao}`;
      expect({ linha, proposito: caso.proposito }).toEqual({ linha, proposito: caso.le !== caso.decide });
      if (caso.le === caso.decide) continue;
      expect(caso.motivo.trim()).not.toBe('');
      expect(caso.decisao.trim()).not.toBe('');
    }
  });

  it('quem decide sempre lê', () => {
    const decidesSemLer = CASOS.filter((caso) => caso.decide && !caso.le).map(
      (caso) => `${caso.perfil} ${caso.tipo} ${caso.excecao}`,
    );

    expect(decidesSemLer).toEqual([]);
  });
});

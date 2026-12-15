import { describe, expect, it } from 'vitest';
import type { FatoDoCampo, PerfilDaFazenda, UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarDecidirLancamento } from './decidirLancamento.ts';
import { criarRegistrarLancamento } from './registrarLancamento.ts';

const QUEM_DECIDE = '00000000-0000-4000-8018-000000000099';
const LINHAS = [{ composicaoId: I.linhaGarrotes, cabecas: 10 }];

const ABATE: FatoDoCampo = {
  tipo: 'abate',
  payload: { loteId: I.loteGarrotes, linhas: LINHAS, pesoVivoKg: 500, pesoCarcacaKg: 250, gta: null },
};

const COMPRA: FatoDoCampo = {
  tipo: 'compra',
  payload: {
    loteId: null,
    novoNome: 'Novilhas compradas',
    pastoId: I.pastoIpe,
    linhas: [
      {
        categoriaId: I.garrote,
        sexo: 'macho',
        era: '2026-01-01',
        racaId: null,
        racaFazendaId: null,
        cabecas: 10,
        pesoMedioKg: null,
      },
    ],
    gta: null,
  },
};

const AJUSTE: FatoDoCampo = {
  tipo: 'estoque_ajuste',
  payload: { insumoId: I.sal, quilosContados: 10, saldoNaContagem: 8, motivo: 'contagem' },
};

function decisor(perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return { ...usuarioDoCampo(perfil), id: QUEM_DECIDE };
}

async function pendente(fato: FatoDoCampo, autor: PerfilDaFazenda) {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const dependencias = {
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  };
  const lancamento = lancamentoDeTeste(fato);
  const gravado = await criarRegistrarLancamento(dependencias)({
    usuario: usuarioDoCampo(autor),
    aparelhoId: 'celular-a',
    segredoHash: 'a'.repeat(64),
    lancamento,
  });
  expect(gravado).toMatchObject({ valor: { situacao: 'aguardando_aprovacao' } });
  return {
    lancamentos,
    decidir: criarDecidirLancamento(dependencias),
    pedido: { fazendaId: I.fazenda, eventoId: lancamento.id },
  };
}

const NEGADOS_NA_COMPRA_E_ABATE: ReadonlyArray<PerfilDaFazenda> = [
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
];

describe('C4 · D-970 · rejeitar segue a mesma regra de aprovar, no caso de uso', () => {
  it.each(NEGADOS_NA_COMPRA_E_ABATE)('o %s não rejeita o abate nem a compra', async (perfil) => {
    for (const fato of [ABATE, COMPRA]) {
      const { decidir, lancamentos, pedido } = await pendente(fato, 'capataz');
      const rejeitar = { ...pedido, usuario: decisor(perfil), decisao: 'rejeitado' as const, motivo: 'Sem GTA' };
      expect(await decidir(rejeitar)).toMatchObject({ erro: { codigo: 'compra_venda_abate_so_admin_ou_dono' } });
      expect(lancamentos.negativas().at(-1)?.codigo).toBe('compra_venda_abate_so_admin_ou_dono');
    }
  });

  it('o admin rejeita o abate e a compra com motivo', async () => {
    for (const fato of [ABATE, COMPRA]) {
      const { decidir, pedido } = await pendente(fato, 'capataz');
      const rejeitar = { ...pedido, usuario: decisor('admin'), decisao: 'rejeitado' as const, motivo: 'Sem GTA' };
      expect(await decidir(rejeitar)).toEqual({ ok: true, valor: 'rejeitado' });
    }
  });

  it.each(['capataz', 'vaqueiro', 'suplementador', 'leitura'] as const)(
    'D-971 · o %s não aprova nem rejeita o ajuste de estoque',
    async (perfil) => {
      for (const decisao of ['aprovado', 'rejeitado'] as const) {
        const { decidir, pedido } = await pendente(AJUSTE, 'gerente');
        expect(await decidir({ ...pedido, usuario: decisor(perfil), decisao, motivo: 'Recontar' })).toMatchObject({
          erro: { codigo: 'ajuste_de_estoque_so_gerente_ou_dono' },
        });
      }
    },
  );
});

describe('C4 · D-991 · ninguém decide o próprio lançamento em revisão, no caso de uso', () => {
  it('o admin que lançou não aceita nem ajusta o próprio lançamento em_revisao', async () => {
    const distribuicao: FatoDoCampo = {
      tipo: 'distribuicao',
      payload: {
        cochoId: I.cochoBuriti,
        loteId: I.loteGarrotes,
        suplementoId: I.mineral,
        sacos: 5,
        instrucaoSacos: 1,
        modo: 'hoje',
        detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      },
    };
    const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
    const dependencias = {
      lancamentos,
      autores: criarAutoresDoCampoEmMemoria({}),
      relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
      ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
    };
    const registrar = criarRegistrarLancamento(dependencias);
    const autor = usuarioDoCampo('admin');
    const enviar = (aparelhoId: string, lancamento = lancamentoDeTeste(distribuicao)) =>
      registrar({ usuario: autor, aparelhoId, segredoHash: 'a'.repeat(64), lancamento });
    await enviar('celular-a');
    const conflito = lancamentoDeTeste(distribuicao);
    expect(await enviar('celular-b', conflito)).toMatchObject({ valor: { situacao: 'em_revisao' } });
    const decidir = criarDecidirLancamento(dependencias);
    const pedido = { fazendaId: I.fazenda, eventoId: conflito.id, usuario: autor };
    expect(await decidir({ ...pedido, decisao: 'aprovado', motivo: null })).toMatchObject({
      erro: { codigo: 'nao_pode_decidir_o_proprio_lancamento' },
    });
    expect(
      await decidir({ ...pedido, decisao: 'ajustado', motivo: 'Eram 4 sacos', ajustar: (lancamento) => lancamento }),
    ).toMatchObject({ erro: { codigo: 'nao_pode_decidir_o_proprio_lancamento' } });
    expect(lancamentos.negativas().map(({ codigo }) => codigo)).toEqual([
      'nao_pode_decidir_o_proprio_lancamento',
      'nao_pode_decidir_o_proprio_lancamento',
    ]);
  });
});

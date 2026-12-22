import { describe, expect, it } from 'vitest';
import { falha, type FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarRegistrarLancamentos } from './registrarLancamento.ts';

const FORA_DA_JANELA = '2026-09-01';

function distribuicao(sacos: number, corrigeLancamentoId?: string): FatoDoCampo {
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId: I.cochoBuriti,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos,
      instrucaoSacos: 1,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      ...(corrigeLancamentoId === undefined ? {} : { corrigeLancamentoId }),
    },
  };
}

describe('SAA-263 · a correção espera o lançamento que o servidor recusou no mesmo lote', () => {
  it('não avalia a correção, e grava o lançamento que não depende do recusado', async () => {
    const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
    const registrar = criarRegistrarLancamentos({
      lancamentos,
      autores: criarAutoresDoCampoEmMemoria({}),
      relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
      ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
    });
    const recusado = lancamentoDeTeste(distribuicao(1), { diaFato: FORA_DA_JANELA });
    const correcao = lancamentoDeTeste(distribuicao(2, recusado.id));
    const outro = lancamentoDeTeste(distribuicao(1));
    const resultados = await registrar({
      usuario: usuarioDoCampo('admin'),
      aparelhoId: 'celular',
      lancamentos: [recusado, correcao, outro],
    });
    expect(resultados[0]).toMatchObject({ erro: { codigo: 'fora_da_janela_do_campo' } });
    expect(resultados[1]).toEqual(falha({ codigo: 'falha_no_servidor' }));
    expect(resultados[2]).toMatchObject({ valor: { situacao: 'aceito' } });
    expect(lancamentos.gravados().map(({ lancamento }) => lancamento.id)).toEqual([outro.id]);
  });
});

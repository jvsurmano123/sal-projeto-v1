import { describe, expect, it } from 'vitest';
import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarRegistrarLancamento } from './registrarLancamento.ts';

function montar() {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const dependencias = {
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  };
  return { lancamentos, registrar: criarRegistrarLancamento(dependencias) };
}

const TRANSFERENCIA_NO_MESMO_RETIRO: FatoDoCampo = {
  tipo: 'transferencia',
  payload: {
    loteId: I.loteGarrotes,
    destinos: [
      {
        pastoId: I.pastoIpe,
        juntarComLoteId: null,
        novoNome: null,
        linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
      },
    ],
  },
};

describe('D-967 · transferência dentro do mesmo retiro vai direto', () => {
  it('o vaqueiro move o lote entre dois pastos do mesmo retiro e o lançamento fica aplicado na hora', async () => {
    const { registrar, lancamentos } = montar();
    const lancamento = lancamentoDeTeste(TRANSFERENCIA_NO_MESMO_RETIRO, { autorId: I.usuario });
    const enviado = {
      usuario: usuarioDoCampo('vaqueiro'),
      aparelhoId: 'celular-a',
      segredoHash: 'a'.repeat(64),
      lancamento,
    };

    expect(await registrar(enviado)).toEqual({
      ok: true,
      valor: { situacao: 'aceito', repeticao: 'primeira_vez' },
    });
    expect(lancamentos.pacoteAtual().lotes.find(({ id }) => id === I.loteGarrotes)?.pastoId).toBe(I.pastoIpe);
  });
});

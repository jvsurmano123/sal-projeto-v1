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

const OUTRA_PESSOA = '00000000-0000-4000-8018-000000000099';

function montar(autores: Parameters<typeof criarAutoresDoCampoEmMemoria>[0]) {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const dependencias = {
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria(autores),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  };
  return { lancamentos, registrar: criarRegistrarLancamento(dependencias) };
}

const DISTRIBUICAO: FatoDoCampo = {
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

describe('D-987 · autor desativado de outra fazenda', () => {
  it('autor desativado que nunca foi da fazenda é recusado', async () => {
    const { registrar, lancamentos } = montar({
      [OUTRA_PESSOA]: { perfil: 'capataz', fazendaId: 'outra-fazenda', ativo: false },
    });
    const deOutraPessoa = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    const enviado = {
      usuario: usuarioDoCampo('capataz'),
      aparelhoId: 'celular-a',
      segredoHash: 'a'.repeat(64),
      lancamento: deOutraPessoa,
    };

    expect(await registrar(enviado)).toEqual({ ok: false, erro: { codigo: 'autor_de_outra_fazenda' } });
    expect(lancamentos.gravados()).toHaveLength(0);
  });
});

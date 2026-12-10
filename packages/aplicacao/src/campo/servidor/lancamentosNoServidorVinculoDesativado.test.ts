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

const OUTRA_PESSOA = '00000000-0000-4000-8018-000000000098';

function montar(autores: Parameters<typeof criarAutoresDoCampoEmMemoria>[0]) {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const registrar = criarRegistrarLancamento({
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria(autores),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  return { lancamentos, registrar };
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

describe('D-1015 · vínculo desativado na fazenda vai para revisão', () => {
  it('a própria pessoa envia a fila que fez quando tinha vínculo e vai para revisão', async () => {
    const { registrar, lancamentos } = montar({});
    const usuario = { ...usuarioDoCampo('capataz'), vinculos: [], vinculosInativos: [I.fazenda] };
    await registrar({
      usuario,
      aparelhoId: 'celular-a',
      segredoHash: 'a'.repeat(64),
      lancamento: lancamentoDeTeste(DISTRIBUICAO),
    });
    const gravado = lancamentos.gravados()[0];
    expect(gravado?.decisao).toBe('em_revisao');
    expect(gravado?.motivoDaRevisao).toMatchObject({ codigo: 'vinculo_desativado' });
  });

  it('quem envia por outra pessoa com vínculo desativado também vai para revisão', async () => {
    const { registrar, lancamentos } = montar({
      [OUTRA_PESSOA]: {
        perfil: 'capataz',
        fazendaId: 'outra-fazenda',
        vinculosInativos: [I.fazenda],
      },
    });
    await registrar({
      usuario: usuarioDoCampo('capataz'),
      aparelhoId: 'celular-a',
      segredoHash: 'a'.repeat(64),
      lancamento: lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA }),
    });
    const gravado = lancamentos.gravados()[0];
    expect(gravado?.decisao).toBe('em_revisao');
    expect(gravado?.motivoDaRevisao).toEqual({
      codigo: 'vinculo_desativado',
      motivo: 'autor_desativado',
      autor_declarado: OUTRA_PESSOA,
    });
  });
});

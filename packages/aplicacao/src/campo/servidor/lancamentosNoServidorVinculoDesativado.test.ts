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
const PESSOA_ATIVA = '00000000-0000-4000-8018-000000000099';
const DESATIVADO_EM = '2026-12-05T12:00:00.000Z';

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
    const usuario = {
      ...usuarioDoCampo('capataz'),
      vinculos: [],
      vinculosInativos: [I.fazenda],
      vinculosInativosEm: { [I.fazenda]: DESATIVADO_EM },
    };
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
        desativadoEm: DESATIVADO_EM,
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
    expect(gravado?.autorId).toBe(I.usuario);
    expect(gravado?.motivoDaRevisao).toEqual({
      codigo: 'vinculo_desativado',
      motivo: 'autor_desativado',
      autor_declarado: OUTRA_PESSOA,
    });
  });

  it('sessão desligada declarando um membro ativo sem par é recusada', async () => {
    const { registrar } = montar({ [PESSOA_ATIVA]: { perfil: 'capataz', fazendaId: I.fazenda } });
    const usuario = {
      ...usuarioDoCampo('capataz'),
      vinculos: [],
      vinculosInativos: [I.fazenda],
      vinculosInativosEm: { [I.fazenda]: DESATIVADO_EM },
    };
    const resultado = await registrar({
      usuario,
      aparelhoId: 'celular-a',
      segredoHash: 'a'.repeat(64),
      lancamento: lancamentoDeTeste(DISTRIBUICAO, { autorId: PESSOA_ATIVA }),
    });
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'sem_vinculo_com_a_fazenda' } });
  });

  it('registro fora da janela do campo é recusado mesmo com vínculo desativado', async () => {
    const { registrar } = montar({});
    const usuario = {
      ...usuarioDoCampo('capataz'),
      vinculos: [],
      vinculosInativos: [I.fazenda],
      vinculosInativosEm: { [I.fazenda]: DESATIVADO_EM },
    };
    const resultado = await registrar({
      usuario,
      aparelhoId: 'celular-a',
      segredoHash: 'a'.repeat(64),
      lancamento: lancamentoDeTeste(DISTRIBUICAO, { diaFato: '2026-01-01' }),
    });
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'fora_da_janela_do_campo' } });
  });

  it('registro depois da desativação é recusado', async () => {
    const { registrar } = montar({});
    const usuario = {
      ...usuarioDoCampo('capataz'),
      vinculos: [],
      vinculosInativos: [I.fazenda],
      vinculosInativosEm: { [I.fazenda]: '2026-12-02T12:00:00.000Z' },
    };
    const resultado = await registrar({
      usuario,
      aparelhoId: 'celular-a',
      segredoHash: 'a'.repeat(64),
      lancamento: lancamentoDeTeste(DISTRIBUICAO),
    });
    expect(resultado).toEqual({ ok: false, erro: { codigo: 'lancamento_apos_desativacao' } });
  });
});

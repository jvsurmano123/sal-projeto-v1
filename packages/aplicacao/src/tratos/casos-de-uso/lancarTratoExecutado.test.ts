import { describe, expect, it } from 'vitest';
import {
  diaDeTeste,
  dosePorHectareDeTeste,
  fusoDeTeste,
  hectaresDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  mesDoAnoDeTeste,
  quilosDeTeste,
} from '@central/dominio/testes';
import type { EventoDoTratoExecutado, PerfilDaFazenda, UsuarioParaAutorizar } from '@central/dominio';
import { criarGeradorDeIdFixo, criarRepositorioDeEventosEmMemoria } from '../../testes/campoEmMemoria.ts';
import { criarLeitorDosTratosEmMemoria, type TratosEmMemoria } from '../../testes/tratosEmMemoria.ts';
import type { OperacaoNoCampo } from '../portas.ts';
import { criarLancarTratoExecutado } from './lancarTratoExecutado.ts';

const FAZENDA_DOS_TRATOS = 'fazenda-boa-vista';
const RETIRO_DO_PASTO = 'retiro-sede';
const AGORA_NOS_TRATOS = instanteDeTeste('2026-10-08T13:00:00Z');

const ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA: OperacaoNoCampo = {
  operacao: {
    id: 'adubacao-out-26',
    nome: 'Adubação de manutenção out/26',
    insumoId: 'adubo-npk',
    dosePorHectare: dosePorHectareDeTeste(150),
    mes: mesDoAnoDeTeste(10),
    pastos: [{ pastoId: 'pasto-1', area: hectaresDeTeste(40) }],
  },
  fusoDaFazenda: fusoDeTeste('America/Cuiaba'),
  retiroDosPastos: [{ pastoId: 'pasto-1', retiroId: RETIRO_DO_PASTO }],
};

function montarCenarioDosTratos(estado: Partial<TratosEmMemoria> = {}) {
  const eventos = criarRepositorioDeEventosEmMemoria<EventoDoTratoExecutado>();
  const lancarTratoExecutado = criarLancarTratoExecutado({
    tratos: criarLeitorDosTratosEmMemoria({
      operacoes: [ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA],
      executados: [],
      ...estado,
    }),
    eventos,
    relogio: { agora: () => AGORA_NOS_TRATOS },
    ids: criarGeradorDeIdFixo(idDeEventoDeTeste(2)),
  });
  return { eventos, lancarTratoExecutado };
}

function usuarioDosTratosDeTeste(perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return {
    id: `usuario-${perfil}`,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DOS_TRATOS, perfil, retiros: [RETIRO_DO_PASTO] }],
    equipeMaxima: [],
  };
}

const FEITO_25_HA = {
  usuario: usuarioDosTratosDeTeste('capataz'),
  fazendaId: FAZENDA_DOS_TRATOS,
  operacaoId: 'adubacao-out-26',
  pastoId: 'pasto-1',
  dia: '2026-10-08',
  areaFeita: 25,
  quantidade: 3750,
};

describe('D-328 · D-099a · lancarTratoExecutado: área feita e quantidade, inclusive parcial, e o insumo sai do estoque', () => {
  it('feito 25 ha com 3.750 kg grava o evento trato_executado v1 com o insumo da operação', async () => {
    const { eventos, lancarTratoExecutado } = montarCenarioDosTratos();

    const resultado = await lancarTratoExecutado(FEITO_25_HA);

    const esperado = {
      id: idDeEventoDeTeste(2),
      tipo: 'trato_executado',
      payloadVersao: 1,
      regraVersao: 1,
      fazendaId: FAZENDA_DOS_TRATOS,
      diaFato: '2026-10-08',
      registradoEm: AGORA_NOS_TRATOS,
      versoesConhecidas: {},
      payload: {
        operacaoId: 'adubacao-out-26',
        pastoId: 'pasto-1',
        insumoId: 'adubo-npk',
        areaFeita: 25,
        quantidade: 3750,
      },
    };
    expect(resultado).toEqual({ ok: true, valor: esperado });
    expect(eventos.registrados).toEqual([esperado]);
  });

  it('com 25 ha já feitos, mais 16 ha passam dos 40 ha do pasto e são recusados', async () => {
    const jaFeito = {
      operacaoId: 'adubacao-out-26',
      pastoId: 'pasto-1',
      dia: diaDeTeste('2026-10-02'),
      areaFeita: hectaresDeTeste(25),
      quantidade: quilosDeTeste(3750),
    };
    const { eventos, lancarTratoExecutado } = montarCenarioDosTratos({ executados: [jaFeito] });

    const resultado = await lancarTratoExecutado({ ...FEITO_25_HA, areaFeita: 16, quantidade: 2400 });

    expect(resultado).toEqual({
      ok: false,
      erro: {
        codigo: 'area_feita_maior_que_o_pasto',
        pastoId: 'pasto-1',
        areaDoPasto: 40,
        areaJaFeita: 25,
        areaFeita: 16,
      },
    });
    expect(eventos.registrados).toEqual([]);
  });

  it('D-730 · trato num dia depois de hoje na fazenda é recusado', async () => {
    const { eventos, lancarTratoExecutado } = montarCenarioDosTratos();

    expect(await lancarTratoExecutado({ ...FEITO_25_HA, dia: '2026-10-09' })).toEqual({
      ok: false,
      erro: { codigo: 'dia_no_futuro', diaFato: '2026-10-09' },
    });
    expect(eventos.registrados).toEqual([]);
  });
});

describe('D-058 · D-057 · lancarTratoExecutado: autorização pela matriz', () => {
  it.each(['admin', 'gerente', 'capataz'] as const)('%s lança o trato', async (perfil) => {
    const { lancarTratoExecutado } = montarCenarioDosTratos();

    expect((await lancarTratoExecutado({ ...FEITO_25_HA, usuario: usuarioDosTratosDeTeste(perfil) })).ok).toBe(true);
  });

  it.each(['vaqueiro', 'suplementador', 'leitura'] as const)('%s é recusado e nada é gravado', async (perfil) => {
    const { eventos, lancarTratoExecutado } = montarCenarioDosTratos();

    expect(await lancarTratoExecutado({ ...FEITO_25_HA, usuario: usuarioDosTratosDeTeste(perfil) })).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'lancar_trato_executado', fazendaId: FAZENDA_DOS_TRATOS },
    });
    expect(eventos.registrados).toEqual([]);
  });

  it('o capataz é recusado num pasto de outro retiro', async () => {
    const deOutroRetiro = {
      ...ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA,
      retiroDosPastos: [{ pastoId: 'pasto-1', retiroId: 'retiro-corrego' }],
    };
    const { lancarTratoExecutado } = montarCenarioDosTratos({ operacoes: [deOutroRetiro] });

    expect(await lancarTratoExecutado(FEITO_25_HA)).toMatchObject({
      ok: false,
      erro: { codigo: 'retiro_fora_do_escopo', retiroId: 'retiro-corrego' },
    });
  });
});

describe('D-328 · lancarTratoExecutado: entrada inválida e o que não existe', () => {
  it.each([
    [
      'operação fora do plano vigente',
      { operacaoId: 'calagem' },
      { codigo: 'operacao_nao_encontrada', fazendaId: FAZENDA_DOS_TRATOS, operacaoId: 'calagem' },
    ],
    [
      'pasto fora da operação',
      { pastoId: 'pasto-9' },
      { codigo: 'pasto_fora_da_operacao', operacaoId: 'adubacao-out-26', pastoId: 'pasto-9' },
    ],
    ['dia que não é data', { dia: '08/10/2026' }, { codigo: 'dia_da_fazenda_invalido', informado: '08/10/2026' }],
    ['área zero', { areaFeita: 0 }, { codigo: 'hectares_invalidos', informado: 0 }],
    ['quantidade negativa', { quantidade: -1 }, { codigo: 'quilos_invalidos', informado: -1 }],
  ])('recusa %s', async (_caso, mudanca, erro) => {
    const { eventos, lancarTratoExecutado } = montarCenarioDosTratos();

    expect(await lancarTratoExecutado({ ...FEITO_25_HA, ...mudanca })).toEqual({ ok: false, erro });
    expect(eventos.registrados).toEqual([]);
  });
});

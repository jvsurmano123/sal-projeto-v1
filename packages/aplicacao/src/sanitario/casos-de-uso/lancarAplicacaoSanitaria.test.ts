import { describe, expect, it } from 'vitest';
import {
  cabecasDeTeste,
  diaDeTeste,
  fusoDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  mesDoAnoDeTeste,
} from '@central/dominio/testes';
import type {
  EventoDeAplicacaoSanitaria,
  ItemDoCalendarioSanitario,
  PerfilDaFazenda,
  UsuarioParaAutorizar,
} from '@central/dominio';
import { criarGeradorDeIdFixo, criarRegistradorDeEventosEmMemoria } from '../../testes/campoEmMemoria.ts';
import { criarLeitorDoSanitarioEmMemoria, type SanitarioEmMemoria } from '../../testes/sanitarioEmMemoria.ts';
import type { LoteDoSanitario } from '../portas.ts';
import { criarLancarAplicacaoSanitaria } from './lancarAplicacaoSanitaria.ts';

const FAZENDA_DO_SANITARIO = 'fazenda-boa-vista';
const RETIRO_SEDE = 'retiro-sede';
const AGORA_NO_SANITARIO = instanteDeTeste('2026-11-05T13:00:00Z');

const VACINA_X_PARA_VACAS_EM_NOVEMBRO: ItemDoCalendarioSanitario = {
  id: 'item-vacina-x',
  categoria: 'vaca_com_cria',
  mes: mesDoAnoDeTeste(11),
  produtoId: 'vacina-x',
  dosePorCabeca: 2,
};

const LOTE_DAS_210_VACAS: LoteDoSanitario = {
  loteId: 'lote-vacas',
  retiroId: RETIRO_SEDE,
  versao: 4,
  fusoDaFazenda: fusoDeTeste('America/Cuiaba'),
  linhas: [{ categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(210) }],
};

function montarCenarioDoSanitario(estado: Partial<SanitarioEmMemoria> = {}) {
  const eventos = criarRegistradorDeEventosEmMemoria<EventoDeAplicacaoSanitaria>();
  const lancarAplicacaoSanitaria = criarLancarAplicacaoSanitaria({
    sanitario: criarLeitorDoSanitarioEmMemoria({
      lotes: [LOTE_DAS_210_VACAS],
      itens: [VACINA_X_PARA_VACAS_EM_NOVEMBRO],
      aplicacoes: [],
      ...estado,
    }),
    eventos,
    relogio: { agora: () => AGORA_NO_SANITARIO },
    ids: criarGeradorDeIdFixo(idDeEventoDeTeste(1)),
  });
  return { eventos, lancarAplicacaoSanitaria };
}

function usuarioDaFazendaDeTeste(perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return {
    id: `usuario-${perfil}`,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DO_SANITARIO, perfil, retiros: [RETIRO_SEDE] }],
    equipeMaxima: [],
  };
}

const BAIXA_DE_48 = {
  usuario: usuarioDaFazendaDeTeste('vaqueiro'),
  fazendaId: FAZENDA_DO_SANITARIO,
  loteId: 'lote-vacas',
  itemId: 'item-vacina-x',
  dia: '2026-11-05',
  cabecas: 48,
};

describe('D-354 · D-134 · lancarAplicacaoSanitaria: a fazenda dá baixa lote a lote, inclusive parcial', () => {
  it('baixa parcial de 48 nas 210 vacas grava o evento aplicacao_sanitaria v1 com o produto que sai do estoque', async () => {
    const { eventos, lancarAplicacaoSanitaria } = montarCenarioDoSanitario();

    const resultado = await lancarAplicacaoSanitaria(BAIXA_DE_48);

    const esperado = {
      id: idDeEventoDeTeste(1),
      tipo: 'aplicacao_sanitaria',
      payloadVersao: 1,
      regraVersao: 1,
      fazendaId: FAZENDA_DO_SANITARIO,
      diaFato: '2026-11-05',
      registradoEm: AGORA_NO_SANITARIO,
      versoesConhecidas: { lote: { 'lote-vacas': 4 } },
      payload: {
        itemId: 'item-vacina-x',
        loteId: 'lote-vacas',
        produtoId: 'vacina-x',
        cabecas: 48,
        quantidadeDoProduto: 96,
      },
    };
    expect(resultado).toEqual({ ok: true, valor: esperado });
    expect(eventos.registrados).toEqual([esperado]);
  });

  it('com 48 já baixadas, faltam 162: a baixa de 163 é recusada e nada é gravado', async () => {
    const jaBaixadas = {
      itemId: 'item-vacina-x',
      loteId: 'lote-vacas',
      dia: diaDeTeste('2026-11-04'),
      produtoId: 'vacina-x',
      cabecas: cabecasDeTeste(48),
    };
    const { eventos, lancarAplicacaoSanitaria } = montarCenarioDoSanitario({ aplicacoes: [jaBaixadas] });

    const resultado = await lancarAplicacaoSanitaria({ ...BAIXA_DE_48, cabecas: 163 });

    expect(resultado).toEqual({
      ok: false,
      erro: {
        codigo: 'cabecas_acima_do_que_falta',
        itemId: 'item-vacina-x',
        loteId: 'lote-vacas',
        faltam: 162,
        informado: 163,
      },
    });
    expect(eventos.registrados).toEqual([]);
  });

  it('D-730 · baixa num dia depois de hoje na fazenda é recusada', async () => {
    const { eventos, lancarAplicacaoSanitaria } = montarCenarioDoSanitario();

    const resultado = await lancarAplicacaoSanitaria({ ...BAIXA_DE_48, dia: '2026-11-06' });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'dia_no_futuro', diaFato: '2026-11-06' } });
    expect(eventos.registrados).toEqual([]);
  });
});

describe('D-058 · D-057 · lancarAplicacaoSanitaria: autorização pela matriz', () => {
  it.each(['admin', 'gerente', 'capataz', 'vaqueiro'] as const)('%s dá baixa sanitária', async (perfil) => {
    const { lancarAplicacaoSanitaria } = montarCenarioDoSanitario();

    const resultado = await lancarAplicacaoSanitaria({ ...BAIXA_DE_48, usuario: usuarioDaFazendaDeTeste(perfil) });

    expect(resultado.ok).toBe(true);
  });

  it.each(['suplementador', 'leitura'] as const)('%s é recusado e nada é gravado', async (perfil) => {
    const { eventos, lancarAplicacaoSanitaria } = montarCenarioDoSanitario();

    const resultado = await lancarAplicacaoSanitaria({ ...BAIXA_DE_48, usuario: usuarioDaFazendaDeTeste(perfil) });

    expect(resultado).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'dar_baixa_sanitaria', fazendaId: FAZENDA_DO_SANITARIO },
    });
    expect(eventos.registrados).toEqual([]);
  });

  it('o capataz é recusado num lote de outro retiro', async () => {
    const { lancarAplicacaoSanitaria } = montarCenarioDoSanitario({
      lotes: [
        {
          loteId: 'lote-vacas',
          retiroId: 'retiro-corrego',
          versao: 1,
          fusoDaFazenda: fusoDeTeste('America/Cuiaba'),
          linhas: [{ categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(210) }],
        },
      ],
    });

    const resultado = await lancarAplicacaoSanitaria({ ...BAIXA_DE_48, usuario: usuarioDaFazendaDeTeste('capataz') });

    expect(resultado).toMatchObject({
      ok: false,
      erro: { codigo: 'retiro_fora_do_escopo', retiroId: 'retiro-corrego' },
    });
  });
});

describe('D-354 · lancarAplicacaoSanitaria: entrada inválida e o que não existe', () => {
  it.each([
    [
      'lote que não existe',
      { loteId: 'lote-sumido' },
      { codigo: 'lote_nao_encontrado', fazendaId: FAZENDA_DO_SANITARIO, loteId: 'lote-sumido' },
    ],
    [
      'item fora do calendário vigente',
      { itemId: 'item-sumido' },
      { codigo: 'item_nao_encontrado', fazendaId: FAZENDA_DO_SANITARIO, itemId: 'item-sumido' },
    ],
    ['dia que não é data', { dia: '2026-13-01' }, { codigo: 'dia_da_fazenda_invalido', informado: '2026-13-01' }],
    ['cabeças quebradas', { cabecas: 1.5 }, { codigo: 'cabecas_invalidas', informado: 1.5 }],
  ])('recusa %s', async (_caso, mudanca, erro) => {
    const { eventos, lancarAplicacaoSanitaria } = montarCenarioDoSanitario();

    expect(await lancarAplicacaoSanitaria({ ...BAIXA_DE_48, ...mudanca })).toEqual({ ok: false, erro });
    expect(eventos.registrados).toEqual([]);
  });

  it('lote sem cabeças da categoria do item não tem aplicação prevista', async () => {
    const { lancarAplicacaoSanitaria } = montarCenarioDoSanitario({
      itens: [
        {
          id: 'item-vacina-x',
          categoria: 'garrote',
          mes: mesDoAnoDeTeste(11),
          produtoId: 'vacina-x',
          dosePorCabeca: 2,
        },
      ],
    });

    expect(await lancarAplicacaoSanitaria(BAIXA_DE_48)).toEqual({
      ok: false,
      erro: { codigo: 'aplicacao_nao_prevista_no_lote', itemId: 'item-vacina-x', loteId: 'lote-vacas' },
    });
  });

  it('sem conexão para ler o lote, devolve a falha e não grava', async () => {
    const { eventos, lancarAplicacaoSanitaria } = montarCenarioDoSanitario({ semConexao: true });

    expect(await lancarAplicacaoSanitaria(BAIXA_DE_48)).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    expect(eventos.registrados).toEqual([]);
  });
});

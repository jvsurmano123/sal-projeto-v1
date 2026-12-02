import { describe, expect, it } from 'vitest';
import { ErroInterno, type Instante, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import { fracaoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  FAZENDA_EXEMPLO,
  idDoPasto,
} from '../../testes/fazendaExemplo.ts';
import {
  PASTO_A_REVISAR,
  PASTO_DESCONHECIDO,
  PASTO_VEDADO,
  criarPastosDaFazendaExemploEmMemoria,
} from '../../testes/pastosDaFazendaExemplo.ts';
import type { PastoDaLista, PastosDaFazenda } from '../pastosDaFazenda.ts';
import { criarConsultarPastos } from './consultarPastos.ts';

const DOIS_DE_DEZEMBRO = instanteDeTeste('2026-12-02T15:00:00Z');
const MEIO_DA_SECA = instanteDeTeste('2026-08-15T15:00:00Z');

function montarCenario(agora: Instante = DOIS_DE_DEZEMBRO) {
  const exemplo = criarPastosDaFazendaExemploEmMemoria();
  const consultarPastos = criarConsultarPastos({
    pastagem: exemplo.pastagem,
    padroes: exemplo.padroes,
    rebanho: exemplo.rebanho,
    cadastro: exemplo.cadastroDaPastagem,
    relogio: criarRelogioEmMemoria(agora),
  });
  return { exemplo, consultarPastos };
}

function valorDe<T, E>(resultado: Resultado<T, E>): T {
  if (!resultado.ok) throw new ErroInterno(`O teste esperava sucesso: ${JSON.stringify(resultado.erro)}`);
  return resultado.valor;
}

async function pastosDaFazenda(agora?: Instante, usuario: UsuarioParaAutorizar = CONSULTOR_RESPONSAVEL) {
  const { consultarPastos } = montarCenario(agora);
  return valorDe(await consultarPastos({ usuario, fazendaId: FAZENDA_EXEMPLO.id }));
}

function pasto(pastos: PastosDaFazenda, numero: number): PastoDaLista {
  const encontrado = pastos.retiros.flatMap((retiro) => retiro.pastos).find((p) => p.pastoId === idDoPasto(numero));
  if (encontrado === undefined) throw new ErroInterno(`pasto ${String(numero)} fora da lista`);
  return encontrado;
}

describe('T-230 · D-912 · lista de pastos por retiro com a faixa de lotação da época de hoje', () => {
  it('agrupa os pastos por retiro com o nome do retiro', async () => {
    const pastos = await pastosDaFazenda();

    expect(pastos.retiros.map(({ nome, pastos: doRetiro }) => [nome, doRetiro.length])).toEqual([
      ['Sede', 16],
      ['Córrego', 21],
    ]);
  });

  it('em 02/12 a época é águas (nov a mar, 150 dias de safra) e em 15/08 é seca', async () => {
    expect((await pastosDaFazenda()).referencia).toEqual({ dia: '2026-12-02', epoca: 'aguas' });
    expect((await pastosDaFazenda(MEIO_DA_SECA)).referencia.epoca).toBe('seca');
  });

  it('cada pasto traz área formada, forrageira, área efetiva e os lotes com as cabeças', async () => {
    const pasto01 = pasto(await pastosDaFazenda(), 1);

    expect(pasto01.forrageira).toEqual({ id: 'forrageira-braquiarao', nome: 'Braquiarão' });
    expect(pasto01.areaFormada).toBe(5.994);
    expect(pasto01.cadastro?.fracaoDeAreaEfetiva).toBe(1);
    expect(pasto01.lotes).toEqual([
      { loteId: 'lote-garrotes-a', nome: 'G-01', cabecas: 126 },
      { loteId: 'lote-garrotes-b', nome: 'G-02', cabecas: 20 },
    ]);
  });

  it('o pasto ocupado traz a carga, o suporte da época e a classificação da faixa', async () => {
    const { lotacao } = pasto(await pastosDaFazenda(), 1);

    expect(lotacao.situacao).toBe('calculada');
    if (lotacao.situacao !== 'calculada' || lotacao.lotacao.situacao !== 'ocupado') throw new ErroInterno('ocupado');
    expect(lotacao.lotacao.classificacao.faixa).toBe('vermelho');
    expect(lotacao.lotacao.suporte).toBeCloseTo(lotacao.suporteNasEpocas.nasAguas, 9);
  });
});

describe('D-917 · pasto vedado aparece como "vedado até dd/mm"', () => {
  it('o pasto vedado de 15/11/2026 a 28/02/2027 fica vedado até 28/02/2027 em 02/12', async () => {
    const vedado = pasto(await pastosDaFazenda(), PASTO_VEDADO);

    expect(vedado.vedadoAte).toBe('2027-02-28');
    expect(vedado.lotacao.situacao === 'calculada' && vedado.lotacao.lotacao.situacao).toBe('vedado');
  });

  it('pasto sem vedação no dia não tem "vedado até"', async () => {
    expect(pasto(await pastosDaFazenda(), 1).vedadoAte).toBeUndefined();
  });
});

describe('PR 336 · pasto sem parâmetros fica "a revisar" e lote em pasto desconhecido vira aviso', () => {
  it('o pasto sem forrageira nem área efetiva aparece na lista como sem parâmetros', async () => {
    const aRevisar = pasto(await pastosDaFazenda(), PASTO_A_REVISAR);

    expect(aRevisar.lotacao.situacao).toBe('sem_parametros');
    expect(aRevisar.forrageira).toBeUndefined();
  });

  it('o lote num pasto que não está no cadastro vira aviso, sem sumir da conta', async () => {
    const { avisos, pastosSemParametros, lotesEmPastoDesconhecido } = await pastosDaFazenda();

    expect(pastosSemParametros).toBe(1);
    expect(avisos).toContainEqual({
      codigo: 'lote_em_pasto_desconhecido',
      loteId: 'lote-vacas-sem-pasto',
      pastoId: idDoPasto(PASTO_DESCONHECIDO),
      cabecas: 40,
    });
    expect(lotesEmPastoDesconhecido).toEqual([
      { loteId: 'lote-vacas-sem-pasto', nome: 'V-01', cabecas: 40, pastoId: idDoPasto(PASTO_DESCONHECIDO) },
    ]);
  });
});

describe('D-048 · T-231 · o padrão Máxima vem junto para mostrar ao lado do ajuste', () => {
  it('traz a forrageira do padrão com o nome e os parâmetros, e o manejo da fazenda', async () => {
    const { padrao } = await pastosDaFazenda();

    expect(padrao.forrageiras.map(({ nome, parametros }) => [nome, parametros.producaoPotencial])).toEqual([
      ['Braquiarão', 11000],
    ]);
    expect(padrao.manejo.ofertaDeForragemNasAguas).toBe(0.05);
  });
});

describe('D-714 · só quem vê a fazenda consulta os pastos', () => {
  it('consultor de outra fazenda é recusado', async () => {
    const { consultarPastos } = montarCenario();

    const resultado = await consultarPastos({ usuario: CONSULTOR_DE_OUTRA_FAZENDA, fazendaId: FAZENDA_EXEMPLO.id });

    expect(resultado.ok ? undefined : resultado.erro.codigo).toBe('sem_vinculo_com_a_fazenda');
  });

  it('fazenda que não está no cadastro devolve fazenda_nao_encontrada', async () => {
    const { consultarPastos } = montarCenario();
    const usuario = {
      ...CONSULTOR_RESPONSAVEL,
      vinculos: [{ papel: 'consultor_responsavel', fazendaId: 'outra' }],
    } as const;

    const resultado = await consultarPastos({ usuario, fazendaId: 'outra' });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'fazenda_nao_encontrada', fazendaId: 'outra' } });
  });
});

describe('D-913 · depois de salvar o ajuste, a lista recalcula a lotação', () => {
  it('o pasto 01 com a área efetiva de 50% passa a usar 2,997 ha nas contas', async () => {
    const { exemplo, consultarPastos } = montarCenario();
    await exemplo.pastagem.guardarParametrosDoPasto({
      fazendaId: FAZENDA_EXEMPLO.id,
      pastoId: idDoPasto(1),
      forrageiraId: 'forrageira-braquiarao',
      fracaoDaAreaEfetiva: fracaoDeTeste(0.5),
      ajuste: null,
      autorId: CONSULTOR_RESPONSAVEL.id,
      ajustadoEm: DOIS_DE_DEZEMBRO,
    });

    const depois = valorDe(await consultarPastos({ usuario: CONSULTOR_RESPONSAVEL, fazendaId: FAZENDA_EXEMPLO.id }));
    const { lotacao } = pasto(depois, 1);

    expect(lotacao.situacao === 'calculada' && lotacao.lotacao.areaEfetiva).toBeCloseTo(2.997, 9);
  });
});

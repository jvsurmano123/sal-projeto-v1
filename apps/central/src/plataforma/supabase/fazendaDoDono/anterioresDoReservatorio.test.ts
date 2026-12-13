import { falha, sucesso } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDaRotina } from '../../../funcionalidades/cliente-rotina/componentes/planilhaDoHistoricoDaRotina.ts';
import { abasDaPlanilhaDaFazenda } from '../../../funcionalidades/fazenda-do-dono/componentes/planilhaDoHistoricoDaFazenda.ts';
import type { AbaDaPlanilha } from '../../../funcionalidades/comum/exportacao/planilha.ts';
import { distribuicoesDaRotina } from '../nucleo/distribuicoesDaRotina.ts';
import { lerAnterioresDoReservatorio, type ConsultaDoAnteriorNoReservatorio } from './anterioresDoReservatorio.ts';
import { distribuicoesDaFazenda } from './distribuicoesDaFazenda.ts';
import type { LinhaDaDistribuicao, LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';

const ANTERIOR: LinhaDaDistribuicao = {
  id: 'anterior',
  dia_fato: '2026-10-30',
  registrado_em: '2026-10-30T10:41:00Z',
  autor_id: 'u1',
  situacao: 'aceito',
  payload: {
    cochoId: 'c2',
    sacos: 5,
    suplementoId: 's1',
    detalhes: { cochoRuim: false, reservatorio: { sacosAntes: 15, sacosColocados: 5 } },
  },
};

const LINHAS: LinhasDasDistribuicoes = {
  fuso: 'America/Cuiaba',
  agora: Date.parse('2026-12-03T12:00:00Z'),
  inicio: '2026-11-04',
  fim: '2026-12-03',
  eventos: [
    {
      id: 'e1',
      dia_fato: '2026-11-30',
      registrado_em: '2026-11-30T10:41:00Z',
      autor_id: 'u1',
      situacao: 'aceito',
      payload: {
        cochoId: 'c1',
        sacos: 7,
        suplementoId: 's1',
        detalhes: { cochoRuim: false, reservatorio: { sacosAntes: 2, sacosColocados: 3 } },
      },
    },
    {
      id: 'e2',
      dia_fato: '2026-11-28',
      registrado_em: '2026-11-28T10:52:00Z',
      autor_id: 'u1',
      situacao: 'aceito',
      payload: { cochoId: 'c3', sacos: 9, suplementoId: 's1', detalhes: { cochoRuim: true } },
    },
  ],
  eventosDoRebanho: [],
  cochos: [
    { id: 'c1', pasto_id: 'p1' },
    { id: 'c2', pasto_id: 'p1' },
    { id: 'c3', pasto_id: 'p2' },
  ],
  pastos: [
    { id: 'p1', nome: 'Pasto 12', retiro_id: 'r1', ativo: true },
    { id: 'p2', nome: 'Aroeira', retiro_id: 'r1', ativo: true },
  ],
  retiros: [{ id: 'r1', nome: 'Sede' }],
  pesos: [{ suplementoId: 's1', pesoKg: 30 }],
  lotes: [],
  composicoes: [],
  panPublicados: [],
  panItens: [],
  panRebanho: [],
  suplementos: [],
  nomes: [{ usuarioId: 'u1', nome: 'Zé Luiz' }],
};

function consultaFalsa(chamadas: Array<ReadonlyArray<string>>): ConsultaDoAnteriorNoReservatorio {
  return (cochoIds) => {
    chamadas.push(cochoIds);
    return Promise.resolve(sucesso(cochoIds.includes('c2') ? ANTERIOR : null));
  };
}

function aba(abas: ReadonlyArray<AbaDaPlanilha>, nome: string): AbaDaPlanilha | undefined {
  return abas.find((candidata) => candidata.nome === nome);
}

const PAR_QUE_CRUZA_O_INICIO = ['Sede', 'Pasto 12', '30/10/2026', '30/11/2026', 31, 20, 2, 18, 0.58];

async function linhasComAnteriores(): Promise<LinhasDasDistribuicoes> {
  const anteriores = await lerAnterioresDoReservatorio(consultaFalsa([]), LINHAS);
  if (!anteriores.ok) throw new Error('a consulta falsa não falha');
  return { ...LINHAS, anterioresDoReservatorio: anteriores.valor };
}

describe('E16.2 · D-844 · CONSUMO BOMBA conta o par que cruza o início do período, como o app atual', () => {
  it('pede o último lançamento anterior só dos pastos com reservatório no período, com todos os cochos do pasto', async () => {
    const chamadas: Array<ReadonlyArray<string>> = [];
    const lido = await lerAnterioresDoReservatorio(consultaFalsa(chamadas), LINHAS);
    expect(chamadas).toEqual([['c1', 'c2']]);
    expect(lido).toEqual(sucesso([ANTERIOR]));
  });

  it('a falha da consulta do anterior derruba a leitura em vez de sair sem o par', async () => {
    const lido = await lerAnterioresDoReservatorio(
      () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
      LINHAS,
    );
    expect(lido).toEqual(falha({ codigo: 'sem_conexao' }));
  });

  it('T-265 · a planilha da rotina traz o par anterior → primeiro do período e não lista o anterior', async () => {
    const historico = distribuicoesDaRotina(await linhasComAnteriores());
    const abas = abasDaPlanilhaDaRotina(historico);
    expect(aba(abas, 'Consumo bomba')?.linhas).toEqual([PAR_QUE_CRUZA_O_INICIO]);
    expect(historico.lancamentos.map((lancamento) => lancamento.id)).toEqual(['e1', 'e2']);
    expect(aba(abas, 'Logística')?.linhas).toHaveLength(2);
    expect(aba(abas, 'Logística')?.linhas.some((linha) => String(linha[0]).startsWith('30/10'))).toBe(false);
  });

  it('T-411 · a planilha da fazenda traz o mesmo par e também não lista o anterior', async () => {
    const historico = distribuicoesDaFazenda(await linhasComAnteriores());
    const abas = abasDaPlanilhaDaFazenda(historico);
    expect(aba(abas, 'Consumo bomba')?.linhas).toEqual([PAR_QUE_CRUZA_O_INICIO]);
    expect(historico.lancamentos.map((lancamento) => lancamento.id)).toEqual(['e1', 'e2']);
    expect(historico.totalDeLancamentos).toBe(2);
    expect(aba(abas, 'Logística')?.linhas).toHaveLength(2);
  });

  it('sem lançamento anterior, o primeiro do período não vira par', async () => {
    const vazio = await lerAnterioresDoReservatorio(() => Promise.resolve(sucesso(null)), LINHAS);
    if (!vazio.ok) throw new Error('a consulta falsa não falha');
    const abas = abasDaPlanilhaDaRotina(distribuicoesDaRotina({ ...LINHAS, anterioresDoReservatorio: vazio.valor }));
    expect(aba(abas, 'Consumo bomba')?.linhas).toEqual([]);
  });
});

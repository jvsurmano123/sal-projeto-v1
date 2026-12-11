import { describe, expect, it } from 'vitest';
import { saldosDasLinhas, type LinhaDoSaldo } from './saldosDoEstoque.ts';

const AGORA = Date.parse('2026-12-03T12:00:00Z');

const MILHO: LinhaDoSaldo = {
  id: 'saldo-do-milho',
  insumo_fazenda_id: 'milho',
  quilos: 12_000,
  sacos: null,
  atualizado_em: '2026-12-03T11:45:00Z',
  insumo_fazenda: { nome: 'Milho moído', estoque_seguranca_kg: 5000 },
  suplemento: null,
  estoque_custo: { quilos_com_preco: 10_000, valor_pago: 12_500 },
};

const PROTEINADO: LinhaDoSaldo = {
  id: 'proteinado',
  insumo_fazenda_id: null,
  quilos: null,
  sacos: 40,
  atualizado_em: '2026-12-03T10:00:00Z',
  insumo_fazenda: null,
  suplemento: { nome: 'Proteinado águas', embalagem: [{ peso_kg: 30, ativo: true }] },
  estoque_custo: null,
};

describe('saldos do estoque lidos do banco (D-111, D-054)', () => {
  it('insumo em kg com custo por tonelada e mínimo da segurança', () => {
    const { insumos } = saldosDasLinhas([MILHO], 'sim', { agora: AGORA });
    expect(insumos).toEqual([
      {
        id: 'milho',
        nome: 'Milho moído',
        tipo: 'insumo',
        unidade: 'kg',
        saldo: 12_000,
        minimo: 5000,
        duraDias: null,
        custoMedio: 1250,
        custoPor: 't',
      },
    ]);
  });

  it('suplemento em sacos sem preço mostra custo vazio, nunca zero inventado (D-043)', () => {
    const [proteinado] = saldosDasLinhas([PROTEINADO], 'sim', { agora: AGORA }).insumos;
    expect(proteinado).toMatchObject({ unidade: 'sc', saldo: 40, custoMedio: null, custoPor: 'sc' });
  });

  it('o banco devolve o custo como um registro só ou como lista: os dois dão o mesmo preço', () => {
    const custo = { quilos_com_preco: 300, valor_pago: 600 };
    const umRegistro = saldosDasLinhas([{ ...PROTEINADO, estoque_custo: custo }], 'sim', { agora: AGORA });
    const lista = saldosDasLinhas([{ ...PROTEINADO, estoque_custo: [custo] }], 'sim', { agora: AGORA });
    expect(lista).toEqual(umRegistro);
    expect(lista.insumos[0]?.custoMedio).toBe(60);
  });

  it('custo do saco usa o peso da embalagem ativa', () => {
    const comPreco = { ...PROTEINADO, estoque_custo: { quilos_com_preco: 300, valor_pago: 600 } };
    expect(saldosDasLinhas([comPreco], 'sim', { agora: AGORA }).insumos[0]?.custoMedio).toBe(60);
  });

  it('quem não vê R$ recebe a marca para esconder a coluna', () => {
    expect(saldosDasLinhas([MILHO], 'nao', { agora: AGORA }).podeVerReais).toBe('nao');
  });

  it('ordena por nome e conta os minutos desde a última atualização', () => {
    const lidos = saldosDasLinhas([PROTEINADO, MILHO], 'sim', { agora: AGORA });
    expect(lidos.insumos.map(({ nome }) => nome)).toEqual(['Milho moído', 'Proteinado águas']);
    expect(lidos.atualizadoHaMin).toBe(15);
  });

  it('E5.2 · a linha do insumo leva o id do insumo da fazenda, que é o que o lançamento usa', () => {
    expect(saldosDasLinhas([MILHO], 'sim', { agora: AGORA }).insumos[0]?.id).toBe('milho');
  });

  it('D-313 · insumo ativo sem saldo gravado aparece com o saldo inicial desconhecido, sem custo inventado', () => {
    const ativos = [
      { id: 'milho', nome: 'Milho moído', estoque_seguranca_kg: 5000 },
      { id: 'ureia', nome: 'Ureia pecuária', estoque_seguranca_kg: 1500 },
    ];
    const { insumos } = saldosDasLinhas([MILHO], 'sim', { agora: AGORA, ativos });
    expect(insumos.map(({ id, saldoInicial }) => [id, saldoInicial])).toEqual([
      ['milho', undefined],
      ['ureia', 'desconhecido'],
    ]);
    expect(insumos[1]).toMatchObject({ saldo: 0, minimo: 1500, custoMedio: null, unidade: 'kg' });
  });

  it('sem saldo no banco a tela fica vazia, sem consumo nem batidas', () => {
    expect(saldosDasLinhas([], 'sim', { agora: AGORA })).toMatchObject({
      insumos: [],
      batidas: [],
      consumo: [],
      atualizadoHaMin: 0,
    });
  });
});

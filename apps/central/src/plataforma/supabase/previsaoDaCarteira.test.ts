import { describe, expect, it } from 'vitest';
import type { LinhasDoNucleo } from './consumoDoPan.ts';
import { previsaoDaCarteira, type LinhasDaPrevisao } from './previsaoDaCarteira.ts';

const NUCLEO: LinhasDoNucleo = {
  fazendas: [
    { id: 'f1', cliente_id: 'c1', regiao_id: 'co' },
    { id: 'f2', cliente_id: 'c1', regiao_id: 'co' },
    { id: 'f3', cliente_id: 'c2', regiao_id: 'co' },
  ],
  documentos: [
    { fazenda_id: 'f1', ano: 2026, versao_publicada_id: 'v1' },
    { fazenda_id: 'f2', ano: 2026, versao_publicada_id: 'v2' },
  ],
  itens: [
    { documento_versao_id: 'v1', categoria_id: 'garrote', mes: 12, g_cab_dia: 200, suplemento_id: 's1' },
    { documento_versao_id: 'v2', categoria_id: 'vaca', mes: 12, g_cab_dia: 100, suplemento_id: 's2' },
    { documento_versao_id: 'v2', categoria_id: 'vaca', mes: 1, g_cab_dia: 50, suplemento_id: 's3' },
  ],
  rebanho: [
    { documento_versao_id: 'v1', categoria_id: 'garrote', mes: 12, cabecas: 100 },
    { documento_versao_id: 'v2', categoria_id: 'vaca', mes: 12, cabecas: 100 },
    { documento_versao_id: 'v2', categoria_id: 'vaca', mes: 1, cabecas: 100 },
  ],
  suplementos: [
    { id: 's1', nome: 'Núcleo Recria 40' },
    { id: 's2', nome: 'Núcleo Recria 40' },
    { id: 's3', nome: 'Proteinado Seca' },
  ],
};

const LINHAS: LinhasDaPrevisao = {
  hoje: '2026-12-03',
  clientes: [
    { id: 'c1', nome: 'Agropecuária Santa Luzia' },
    { id: 'c2', nome: 'Pecuária Boa Vista' },
  ],
  nucleo: NUCLEO,
  embalagens: [
    { suplemento_id: 's1', peso_kg: 30 },
    { suplemento_id: 's2', peso_kg: 30 },
  ],
};

describe('T-113 · previsão de núcleo da carteira', () => {
  it('soma as fazendas do cliente por núcleo, em quilos e em sacos da embalagem ativa arredondados para cima', () => {
    const previsao = previsaoDaCarteira(LINHAS);
    expect(previsao.meses.slice(0, 2)).toEqual(['2026-12', '2027-01']);
    const recria = previsao.linhas.find(({ nucleo }) => nucleo === 'Núcleo Recria 40');
    expect(recria?.quilos.slice(0, 2)).toEqual([930, 0]);
    expect(recria?.sacos?.slice(0, 2)).toEqual([21 + 11, 0]);
    expect(recria?.situacao).toBe('real');
  });

  it('núcleo sem embalagem ativa fica sem sacos, nunca com peso inventado', () => {
    const proteinado = previsaoDaCarteira(LINHAS).linhas.find(({ nucleo }) => nucleo === 'Proteinado Seca');
    expect(proteinado?.quilos.slice(0, 2)).toEqual([0, 155]);
    expect(proteinado?.sacos).toBeNull();
  });

  it('cliente sem PAN publicado aparece como "sem plano", sem números', () => {
    const boaVista = previsaoDaCarteira(LINHAS).linhas.find(({ cliente }) => cliente === 'Pecuária Boa Vista');
    expect(boaVista).toEqual({
      id: 'c2',
      cliente: 'Pecuária Boa Vista',
      nucleo: null,
      quilos: [],
      sacos: [],
      situacao: 'sem_plano',
    });
  });

  it('mostra o peso do saco só quando todas as embalagens usadas pesam o mesmo', () => {
    expect(previsaoDaCarteira(LINHAS).pesoDoSacoKg).toBe(30);
    const misturado = { ...LINHAS, embalagens: [...LINHAS.embalagens, { suplemento_id: 's3', peso_kg: 25 }] };
    expect(previsaoDaCarteira(misturado).pesoDoSacoKg).toBeNull();
  });
});

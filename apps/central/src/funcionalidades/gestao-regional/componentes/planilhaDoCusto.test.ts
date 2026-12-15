import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDoCusto } from './planilhaDoCusto.ts';
import type { CapacidadeEMargemDeExemplo, CustoDoCliente } from '../tiposDosCustos.ts';

const COM_CONTRATO: CustoDoCliente = {
  id: 'c1',
  cliente: 'Cliente A',
  consultor: 'Consultora A',
  horasDeVisita: 4,
  horasDeEscritorio: 6,
  despesas: 100,
  repassado: 50,
  custoDoMes: 1000,
  mensalidade: 4000,
  contrato: 'cadastrado',
};

const SEM_CONTRATO: CustoDoCliente = {
  ...COM_CONTRATO,
  id: 'c2',
  cliente: 'Cliente B',
  custoDoMes: 400,
  mensalidade: null,
  contrato: 'nao_cadastrado',
};

const SEM_BASE: CustoDoCliente = {
  ...COM_CONTRATO,
  id: 'c3',
  cliente: 'Cliente C',
  horasDeEscritorio: null,
  despesas: null,
  repassado: null,
  custoDoMes: null,
};

const CUSTO: CapacidadeEMargemDeExemplo = {
  origem: 'banco',
  alcance: 'Região X',
  periodo: 'dezembro 2026',
  carga: [],
  clientes: [COM_CONTRATO, SEM_CONTRATO, SEM_BASE],
  total: {
    rotulo: 'Região X · 3 clientes',
    horasDeVisita: 12,
    horasDeEscritorio: null,
    despesas: null,
    repassado: null,
    custoDoMes: null,
    mensalidade: null,
  },
};

function abaDa(visao: 'horas' | 'capacidade' | 'margem') {
  const aba = abasDaPlanilhaDoCusto(CUSTO, visao)[0];
  if (aba === undefined) throw new Error('planilha sem aba');
  return aba;
}

describe('T-305 · D-210 · planilha do custo por cliente', () => {
  it('D-1038 · o gestor recebe só horas e despesas, sem custo do mês, mensalidade nem margem', () => {
    const aba = abaDa('horas');
    expect(aba.colunas.map(({ titulo }) => titulo)).toEqual([
      'Cliente',
      'Consultor',
      'Horas de visita',
      'Horas de escritório (≈ estimado)',
      'Despesas da Máxima (R$)',
      'Repassado ao cliente (R$)',
    ]);
    expect(aba.linhas[0]).toEqual(['Cliente A', 'Consultora A', 4, 6, 100, 50]);
    expect(aba.nome).toBe('Horas por cliente');
  });

  it('a diretoria recebe na capacidade o custo do mês, com o escritório marcado como estimado, e sem mensalidade nem margem', () => {
    const titulos = abaDa('capacidade').colunas.map(({ titulo }) => titulo);
    expect(titulos).toEqual([
      'Cliente',
      'Consultor',
      'Horas de visita',
      'Horas de escritório (≈ estimado)',
      'Despesas da Máxima (R$)',
      'Repassado ao cliente (R$)',
      'Custo do mês (R$)',
    ]);
    expect(titulos.some((titulo) => /Mensalidade|Margem/.test(titulo))).toBe(false);
    expect(abaDa('capacidade').linhas[0]).toEqual(['Cliente A', 'Consultora A', 4, 6, 100, 50, 1000]);
  });

  it('a diretoria recebe a mensalidade e a margem calculada só com o custo da Máxima (D-973)', () => {
    const aba = abaDa('margem');
    expect(aba.colunas.slice(-3).map(({ titulo }) => titulo)).toEqual([
      'Mensalidade (R$)',
      'Margem (R$)',
      'Margem (%)',
    ]);
    expect(aba.linhas[0]?.slice(-3)).toEqual([4000, 3000, 75]);
  });

  it('cliente sem contrato sai com "contrato não cadastrado" no custo, na mensalidade e na margem (D-981)', () => {
    const linha = abaDa('margem').linhas[1];
    expect(linha?.slice(-4)).toEqual([
      'contrato não cadastrado',
      'contrato não cadastrado',
      'contrato não cadastrado',
      'contrato não cadastrado',
    ]);
  });

  it('valor sem registro sai "sem base", nunca zero', () => {
    expect(abaDa('margem').linhas[2]).toEqual([
      'Cliente C',
      'Consultora A',
      4,
      'sem base',
      'sem base',
      'sem base',
      'sem base',
      4000,
      'sem base',
      'sem base',
    ]);
  });

  it('a última linha é o total da região', () => {
    const linhas = abaDa('capacidade').linhas;
    expect(linhas[linhas.length - 1]).toEqual([
      'Região X · 3 clientes',
      null,
      12,
      'sem base',
      'sem base',
      'sem base',
      'sem base',
    ]);
  });
});

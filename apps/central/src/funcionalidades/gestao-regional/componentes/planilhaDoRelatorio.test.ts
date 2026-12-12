import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDoRelatorio } from './planilhaDoRelatorio.ts';
import type { RelatorioGerencialDeExemplo } from '../tiposDosCustos.ts';

const RELATORIO: RelatorioGerencialDeExemplo = {
  origem: 'banco',
  periodo: 'novembro 2026',
  regiao: 'Região X',
  manchete: 'Manchete do mês',
  resumo: 'Resumo do mês',
  geradoEm: 'gerado em 01/12/2026',
  secoes: [
    { id: 'saude', rotulo: 'Saúde da carteira', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
    { id: 'equipe', rotulo: 'Equipe', exigeDiretoria: 'nao', marcadaDeInicio: 'sim' },
  ],
  indicadores: [{ rotulo: 'Clientes', valor: '12' }],
  carga: [
    { id: 'a', nome: 'Consultora A', horas: 90, capacidade: 120 },
    { id: 'b', nome: 'Consultor B', horas: 40, capacidade: null },
  ],
};

describe('T-308 · D-210 · planilha do relatório gerencial', () => {
  it('leva só as seções marcadas', () => {
    expect(abasDaPlanilhaDoRelatorio(RELATORIO, ['equipe']).map(({ nome }) => nome)).toEqual([
      'Resumo',
      'Carga da equipe',
    ]);
    expect(abasDaPlanilhaDoRelatorio(RELATORIO, ['saude', 'equipe']).map(({ nome }) => nome)).toEqual([
      'Resumo',
      'Indicadores',
      'Carga da equipe',
    ]);
  });

  it('carga sem capacidade-alvo sai "sem base"', () => {
    const carga = abasDaPlanilhaDoRelatorio(RELATORIO, ['equipe']).find(({ nome }) => nome === 'Carga da equipe');
    expect(carga?.linhas).toEqual([
      ['Consultora A', 90, 120, 75],
      ['Consultor B', 40, 'sem base', 'sem base'],
    ]);
  });
});

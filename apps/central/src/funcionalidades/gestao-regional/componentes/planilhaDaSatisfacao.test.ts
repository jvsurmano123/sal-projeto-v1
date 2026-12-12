import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDaSatisfacao } from './planilhaDaSatisfacao.ts';
import type { SatisfacaoDeExemplo } from '../tiposDosCustos.ts';

const SATISFACAO: SatisfacaoDeExemplo = {
  origem: 'banco',
  regiao: 'Região X',
  trimestre: '4º trimestre 2026',
  nps: null,
  respondentes: 2,
  donos: 5,
  promotores: 50,
  neutros: 0,
  detratores: 50,
  notaDasVisitas: null,
  notasDasVisitas: null,
  notaDasEntregas: null,
  notasDasEntregas: null,
  notasBaixas: null,
  respostas: [
    { id: 'r1', nota: 9, escala: '0 a 10', titulo: 'Resposta alta', comentario: '', origem: 'Fazenda X' },
    { id: 'r2', nota: 3, escala: '0 a 10', titulo: 'Resposta baixa', comentario: 'Texto livre', origem: 'Fazenda Y' },
  ],
  consultores: [{ nome: 'Consultora A', nps: null, visita: null, observacao: 'poucas respostas' }],
};

function aba(nome: string, filtro: 'todas' | 'com_comentario' | 'baixas' = 'todas') {
  return abasDaPlanilhaDaSatisfacao(SATISFACAO, filtro).find((outra) => outra.nome === nome);
}

describe('T-306 · D-210 · planilha da satisfação', () => {
  it('exporta só as respostas do filtro escolhido e registra o filtro no resumo', () => {
    expect(aba('Respostas', 'baixas')?.linhas).toEqual([[3, '0 a 10', 'Resposta baixa', 'Texto livre', 'Fazenda Y']]);
    expect(aba('Resumo', 'baixas')?.linhas).toContainEqual(['Filtro das respostas', 'Notas baixas']);
    expect(aba('Respostas', 'todas')?.linhas).toHaveLength(2);
  });

  it('NPS e notas sem coleta saem "sem base", nunca zero', () => {
    expect(aba('Resumo')?.linhas).toContainEqual(['NPS do trimestre', 'sem base']);
    expect(aba('Resumo')?.linhas).toContainEqual(['Nota das visitas (1 a 5)', 'sem base']);
    expect(aba('Por consultor')?.linhas).toEqual([['Consultora A', 'sem base', 'sem base', 'poucas respostas']]);
  });
});

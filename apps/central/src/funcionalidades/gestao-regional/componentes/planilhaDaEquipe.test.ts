import { describe, expect, it } from 'vitest';
import { abasDaPlanilhaDaEquipe } from './planilhaDaEquipe.ts';
import type { ConsultorDaEquipe, EquipeDeExemplo } from '../tipos.ts';

const ACIMA: ConsultorDaEquipe = {
  id: 'a',
  nome: 'Consultora A',
  iniciais: 'CA',
  detalhe: '3 clientes',
  visitasFeitas: 5,
  visitasContratadas: 6,
  entregasEmDia: 4,
  entregasPrevistas: 5,
  entregasVencidas: 5,
  alertas: 2,
  clientesNoVermelho: 1,
  horas: 150,
  capacidade: 100,
  situacao: 'sobrecarga',
  visitasDaSemana: 2,
  entregasAVencer: 1,
};

const SEM_REGISTRO: ConsultorDaEquipe = {
  ...ACIMA,
  id: 'b',
  nome: 'Consultor B',
  visitasContratadas: null,
  entregasEmDia: null,
  entregasPrevistas: null,
  entregasVencidas: null,
  alertas: null,
  clientesNoVermelho: null,
  horas: null,
  capacidade: null,
  situacao: 'sem_base',
};

const EQUIPE: EquipeDeExemplo = {
  origem: 'banco',
  regiao: 'Região X',
  periodo: 'dezembro 2026',
  clientes: 4,
  visitasAtrasadas: 1,
  entregasAlvo: null,
  entregasPercentual: null,
  clientesNoVermelho: null,
  renovacoesEm60Dias: 0,
  cargaMedia: null,
  consultoresAcimaDaCapacidade: null,
  consultores: [ACIMA, SEM_REGISTRO],
};

describe('T-300 · D-210 · planilha da equipe', () => {
  it('leva as colunas da tabela, com a carga em % e a situação em palavra', () => {
    const [aba] = abasDaPlanilhaDaEquipe(EQUIPE, 'todos');
    expect(aba?.colunas.map(({ titulo }) => titulo)).toEqual([
      'Consultor',
      'Detalhe',
      'Visitas feitas',
      'Visitas contratadas',
      'Entregas em dia',
      'Entregas previstas',
      'Entregas vencidas',
      'Alertas',
      'Clientes no vermelho',
      'Horas no mês',
      'Capacidade-alvo (h)',
      'Carga (%)',
      'Situação',
    ]);
    expect(aba?.linhas[0]).toEqual(['Consultora A', '3 clientes', 5, 6, 4, 5, 5, 2, 1, 150, 100, 150, 'Sobrecarga']);
  });

  it('sem registro sai "sem base", nunca zero', () => {
    const [aba] = abasDaPlanilhaDaEquipe(EQUIPE, 'todos');
    expect(aba?.linhas[1]?.slice(3)).toEqual([
      'sem base',
      'sem base',
      'sem base',
      'sem base',
      'sem base',
      'sem base',
      'sem base',
      'sem base',
      'sem base',
      'Sem base',
    ]);
  });

  it('exporta só os consultores do filtro escolhido e registra o filtro', () => {
    const [aba, filtro] = abasDaPlanilhaDaEquipe(EQUIPE, 'acima');
    expect(aba?.linhas.map((linha) => linha[0])).toEqual(['Consultora A']);
    expect(filtro?.linhas).toContainEqual(['Filtro aplicado', 'Acima da capacidade']);
    expect(filtro?.linhas).toContainEqual(['Consultores exportados', 1]);
  });
});

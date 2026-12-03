import { describe, expect, it } from 'vitest';
import { acoesDaRotina, type AcaoLida, type LidoDasAcoes } from './acoesDaRotina.ts';

const HOJE = '2026-12-03';

function aberta(id: string, prazoIso: string): AcaoLida {
  return { id, titulo: `Ação ${id}`, prazoIso, responsavelId: 'u1', situacao: 'aberta', feitaEm: null };
}

const BASE: LidoDasAcoes = {
  hojeIso: HOJE,
  autores: new Map([['u1', 'Gerente']]),
  acoes: [
    aberta('a1', '2026-11-25'),
    aberta('a2', '2026-12-03'),
    aberta('a3', '2026-12-06'),
    aberta('a4', '2026-12-20'),
    { ...aberta('a5', '2026-12-01'), situacao: 'feita', feitaEm: '2026-12-02T10:00:00Z' },
    { ...aberta('a6', '2026-01-10'), situacao: 'validada', feitaEm: '2025-06-01T10:00:00Z' },
    { ...aberta('a7', '2026-12-01'), situacao: 'cancelada' },
  ],
};

describe('ações da rotina lidas do banco (T-261)', () => {
  it('classifica pelo prazo no dia da fazenda e esconde o que não está aberta', () => {
    const resultado = acoesDaRotina(BASE);
    expect(resultado.acoes.map((acao) => [acao.id, acao.situacao, acao.rotuloDaSituacao, acao.prazo])).toEqual([
      ['a1', 'atrasada', 'Atrasada', 'venceu 25/11'],
      ['a2', 'vence', 'Vence hoje', '03/12'],
      ['a3', 'vence', 'Vence em 3 dias', '06/12'],
      ['a4', 'aberta', 'Aberta', '20/12'],
    ]);
  });

  it('conta como concluídas este ano só as feitas ou validadas com data no ano', () => {
    expect(acoesDaRotina(BASE).concluidasNoAno).toBe(1);
  });

  it('usa o nome de quem responde quando a equipe não pode ler o nome', () => {
    const resultado = acoesDaRotina({ ...BASE, autores: new Map() });
    expect(resultado.acoes[0]?.responsavel).toBe('Equipe Máxima');
  });

  it('sem ações, a tela fica vazia e o contador zerado', () => {
    expect(acoesDaRotina({ ...BASE, acoes: [] })).toEqual({ acoes: [], concluidasNoAno: 0 });
  });
});

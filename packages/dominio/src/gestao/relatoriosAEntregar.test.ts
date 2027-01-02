import { describe, expect, it } from 'vitest';
import { daFazenda, daMaxima, FAZENDA } from './gestaoDeTeste.ts';
import { prazoDoRelatorio, relatoriosAEntregar, situacaoDoRelatorio } from './relatoriosAEntregar.ts';

const VISITA = {
  visitaId: 'v1',
  fazendaId: FAZENDA,
  consultorId: 'consultor_secundario',
  dia: '2026-12-21',
  prazoEmDias: 7,
};

describe('SAA-267 · placar 17 · relatórios a entregar', () => {
  it.each([
    ['2026-12-21', 'no_prazo', 'Vence em 7 dias'],
    ['2026-12-25', 'no_prazo', 'Vence em 3 dias'],
    ['2026-12-27', 'no_prazo', 'Vence em 1 dia'],
    ['2026-12-28', 'vence_hoje', 'Vence hoje'],
    ['2026-12-29', 'atrasado', 'Atrasado há 1 dia'],
    ['2026-12-30', 'atrasado', 'Atrasado há 2 dias'],
  ])('em %s diz o prazo contado do dia da visita', (hoje, situacao, texto) => {
    expect(prazoDoRelatorio(VISITA, hoje)).toMatchObject({ vence: '2026-12-28', situacao, texto });
  });

  it('dia que não existe não derruba a lista', () => {
    expect(prazoDoRelatorio({ ...VISITA, dia: '2026-02-31' }, '2026-12-21')).toBeNull();
  });

  it('aparece para quem fez a visita e para o responsável, o mais atrasado primeiro', () => {
    const visitas = [VISITA, { ...VISITA, visitaId: 'v0', dia: '2026-12-01' }];
    const ids = (usuario: Parameters<typeof relatoriosAEntregar>[1]) =>
      relatoriosAEntregar(visitas, usuario, '2026-12-21').map(({ visitaId }) => visitaId);
    expect(ids(daMaxima('consultor_secundario'))).toEqual(['v0', 'v1']);
    expect(ids(daMaxima('consultor_responsavel'))).toEqual(['v0', 'v1']);
    expect(ids(daMaxima('consultor_secundario', 'outra-pessoa'))).toEqual([]);
    expect(ids(daFazenda('gerente'))).toEqual([]);
  });

  it('placar 18 · o histórico diz se foi entregue, com a data', () => {
    const entrega = { entregueEm: '2026-12-22T10:00:00Z', versao: 2 };
    expect(situacaoDoRelatorio({ situacao: 'concluida' }, entrega)).toEqual({ estado: 'entregue', ...entrega });
    expect(situacaoDoRelatorio({ situacao: 'concluida' }, null)).toEqual({ estado: 'pendente' });
    expect(situacaoDoRelatorio({ situacao: 'agendada' }, null)).toEqual({ estado: 'nao_se_aplica' });
  });
});

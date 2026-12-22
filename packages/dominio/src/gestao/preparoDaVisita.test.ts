import { describe, expect, it } from 'vitest';
import { acoesDoPreparo, montarPreparo, preparoDepoisDosFatos, type PreparoLido } from './preparoDaVisita.ts';
import { FAZENDA } from './gestaoDeTeste.ts';
import { respondido, ROTEIRO_DE_TESTE, ULTIMA_ENTREGUE } from './relatorioDeTeste.ts';

const EM = '2026-12-21T13:00:00Z';
const acao = (id: string, troca: Partial<PreparoLido['acoes'][number]> = {}): PreparoLido['acoes'][number] => ({
  id,
  titulo: `Ação ${id}`,
  detalhe: '',
  prazo: '2026-12-30',
  responsavelId: 'gerente',
  responsavel: 'Gerente de Teste',
  situacao: 'aberta',
  motivo: null,
  feitaEm: null,
  validadaEm: null,
  ...troca,
});

const LIDO: PreparoLido = {
  fazendaId: FAZENDA,
  geradoEm: EM,
  ultima: {
    ...ULTIMA_ENTREGUE,
    resumo: 'Cerca caída.',
    checkinEm: '2026-11-21T12:00:00Z',
    roteiroVersaoId: 'versao-1',
    roteiro: [respondido('limpo', 'ok'), respondido('espaco', 'atencao'), respondido('invasoras', 'problema')],
  },
  acoes: [
    acao('aberta'),
    acao('feita', { situacao: 'feita', feitaEm: EM }),
    acao('vencida', { prazo: '2026-12-20' }),
    acao('validada', { situacao: 'validada', validadaEm: '2026-12-01T10:00:00Z' }),
    acao('validada-antes', { situacao: 'validada', validadaEm: '2026-11-01T10:00:00Z' }),
    acao('cancelada', { situacao: 'cancelada' }),
  ],
  anterior: null,
  alertas: [],
  pastos: [],
  roteiros: [ROTEIRO_DE_TESTE],
};
const situacao = (preparo: ReturnType<typeof montarPreparo>, id: string) =>
  preparo.acoes.find((lida) => lida.id === id)?.situacao;

describe('SAA-267 · placar 8 · preparo da visita', () => {
  it('traz os itens que ficaram em Problema ou Atenção, com a pergunta escrita', () => {
    expect(montarPreparo(LIDO).ultima?.itens?.map(({ pergunta }) => pergunta)).toEqual([
      'Pergunta de invasoras',
      'Pergunta de espaco',
    ]);
  });

  it('ordena vencidas, feitas a conferir, abertas e cumpridas desde a última', () => {
    expect(acoesDoPreparo(montarPreparo(LIDO), '2026-12-21').map(({ id }) => id)).toEqual([
      'vencida',
      'feita',
      'aberta',
      'validada',
    ]);
  });

  it('na primeira visita não há última nem cumpridas', () => {
    const preparo = montarPreparo({ ...LIDO, ultima: null });
    expect(preparo.ultima).toBeNull();
    expect(preparo.acoes.map(({ id }) => id)).toEqual(['aberta', 'feita', 'vencida']);
  });

  it('com visita anterior que não foi entregue, tudo o que foi validado aparece', () => {
    const anterior = { visitaId: 'visita-sem-entrega', encerradaEm: '2026-11-21T15:00:00Z' };
    const preparo = montarPreparo({ ...LIDO, ultima: null, anterior });
    expect(preparo).toMatchObject({ ultima: null, temVisitaAnterior: true });
    expect(preparo.acoes.map(({ id }) => id)).toEqual(['aberta', 'feita', 'vencida', 'validada', 'validada-antes']);
    expect(montarPreparo({ ...LIDO, anterior }).acoes.map(({ id }) => id)).not.toContain('validada-antes');
    expect(montarPreparo({ ...LIDO, ultima: null }).temVisitaAnterior).toBe(false);
  });

  it('respostas ilegíveis da última não derrubam o resto', () => {
    const ultima = LIDO.ultima === null ? null : { ...LIDO.ultima, roteiro: null };
    const preparo = montarPreparo({ ...LIDO, ultima });
    expect(preparo.ultima).toMatchObject({ itens: null, resumo: 'Cerca caída.' });
  });
});

describe('SAA-267 · placar 10 · validar e reabrir sem sinal mudam o preparo do aparelho', () => {
  const preparo = montarPreparo(LIDO);

  it('valida só a feita', () => {
    const depois = preparoDepoisDosFatos(preparo, [
      { tipo: 'acao_validada', payload: { acaoId: 'feita', visitaId: null, em: EM } },
      { tipo: 'acao_validada', payload: { acaoId: 'aberta', visitaId: null, em: EM } },
    ]);
    expect([situacao(depois, 'feita'), situacao(depois, 'aberta')]).toEqual(['validada', 'aberta']);
  });

  it('reabre com o motivo e aceita feita de novo', () => {
    const reaberta = preparoDepoisDosFatos(preparo, [
      { tipo: 'acao_reaberta', payload: { acaoId: 'feita', visitaId: null, motivo: ' Faltou um lado ', em: EM } },
    ]);
    expect(reaberta.acoes.find(({ id }) => id === 'feita')).toMatchObject({
      situacao: 'aberta',
      motivo: 'Faltou um lado',
    });
    const feita = preparoDepoisDosFatos(reaberta, [
      { tipo: 'acao_feita', payload: { acaoId: 'feita', observacao: null } },
    ]);
    expect(situacao(feita, 'feita')).toBe('feita');
  });
});

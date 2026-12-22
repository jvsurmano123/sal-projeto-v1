import { describe, expect, it } from 'vitest';
import { linhasDasEntregasDeTeste, RELATORIO_ENTREGUE, type EntregaDeTeste } from './relatoriosEntreguesDeTeste.ts';
import { ultimaVisitaDaFazenda, type AcaoAtual } from './ultimaVisitaDaFazenda.ts';

function ultima(entregas: ReadonlyArray<EntregaDeTeste>, acoes: ReadonlyArray<AcaoAtual> = []) {
  const { entrega, documento_versao, documento } = linhasDasEntregasDeTeste(entregas);
  return ultimaVisitaDaFazenda(
    {
      fuso: 'America/Cuiaba',
      nomes: [{ usuarioId: 'consultora', nome: 'Ana Prado' }],
      entregas: entrega,
      versoes: documento_versao,
      documentos: documento,
      leituras: [],
    },
    { acoes, hoje: '2026-12-22' },
  );
}

const NOVA: EntregaDeTeste = { id: 'e1', visitaId: 'v1', colunas: { relatorio: RELATORIO_ENTREGUE } };

describe('SAA-267 · placar 19 · último relatório entregue', () => {
  it('sem entrega de visita não há última visita, mesmo com outro documento entregue', () => {
    expect(ultima([])).toBeNull();
    expect(ultima([{ id: 'pan', visitaId: null }])).toBeNull();
  });

  it('mostra o resumo congelado, o dia da visita e o arquivo da entrega', () => {
    expect(ultima([NOVA])).toMatchObject({
      entregaId: 'e1',
      quando: '21/12',
      consultor: 'Ana Prado',
      entregue: 'Entregue em 21/12 às 18:20 · versão 1',
      arquivo: 'f1/e1.pdf',
      relatorio: { resumo: RELATORIO_ENTREGUE.resumo },
    });
  });

  it.each([
    ['aberta', '2026-12-24', 'aberta'],
    ['aberta', '2026-12-20', 'vencida'],
    ['feita', '2026-12-20', 'feita_a_conferir'],
    ['validada', '2026-12-20', 'cumprida'],
    ['cancelada', '2026-12-20', 'cancelada'],
    ['situacao_nova', '2026-12-20', null],
  ])('ação %s com prazo %s aparece como %s', (situacao, prazo, esperada) => {
    expect(ultima([NOVA], [{ id: 'boia', situacao, prazo }])?.relatorio?.combinamos[0]).toMatchObject({
      titulo: 'Consertar a boia',
      situacao: esperada,
    });
  });

  it('ação que a pessoa não lê continua na lista, sem situação inventada', () => {
    expect(ultima([NOVA])?.relatorio?.combinamos.map(({ prazo, situacao }) => [prazo, situacao])).toEqual([
      ['24/12', null],
      ['20/12', null],
    ]);
  });

  it.each([
    ['sem a coluna', undefined],
    ['com a coluna vazia', { relatorio: null }],
    ['com conteúdo que não entende', { relatorio: { formato: 'outro' } }],
  ])('entrega %s ainda oferece o PDF', (_caso, colunas) => {
    const antiga = { id: 'e1', visitaId: 'v1', ...(colunas === undefined ? {} : { colunas }) };
    expect(ultima([antiga])).toMatchObject({
      quando: 'entregue em 21/12',
      consultor: 'Ana Prado',
      arquivo: 'f1/e1.pdf',
      relatorio: null,
    });
  });

  it('versão nova de uma visita antiga não passa na frente da visita mais recente', () => {
    const antiga = { ...RELATORIO_ENTREGUE, dia: '2026-12-01' };
    const recente = ultima([
      NOVA,
      { id: 'e2', visitaId: 'v1', numero: 2, colunas: { relatorio: { ...RELATORIO_ENTREGUE, resumo: 'Versão 2' } } },
      { id: 'e3', visitaId: 'v0', entregueEm: '2026-12-22T12:00:00Z', colunas: { relatorio: antiga } },
    ]);
    expect(recente).toMatchObject({ entregaId: 'e2', versao: 2, relatorio: { resumo: 'Versão 2' } });
  });
});

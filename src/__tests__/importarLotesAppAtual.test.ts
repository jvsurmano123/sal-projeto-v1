import { describe, it, expect } from 'vitest';
import {
  CATEGORIA_A_REVISAR,
  diaDaFazenda,
  eraEstimada,
  pesoImportado,
  planejarImportacaoDosLotes,
  sexoDaComposicao,
  type EntradaDosLotes,
  type LoteDeOrigem,
} from '../../scripts/importacao-app-atual/planejar-lotes.mjs';
import { consultaDeLeitura, gravacaoDoPlano } from '../../scripts/importacao-app-atual/sql.mjs';
import { idDeterministico } from '../../scripts/importar-app-atual.mjs';

const AUTOR = '5eed0001-0000-4000-8000-000000000007';
const FAZENDA_ORIGEM = 'a7a10002-0000-4000-8000-000000000001';
const OUTRA_FAZENDA_ORIGEM = 'a7a10002-0000-4000-8000-000000000002';
const RETIRO_ORIGEM = 'a7a10003-0000-4000-8000-000000000001';
const OUTRO_RETIRO_ORIGEM = 'a7a10003-0000-4000-8000-000000000002';
const PASTO_ORIGEM = 'a7a10004-0000-4000-8000-000000000001';
const PASTO_DA_OUTRA_FAZENDA = 'a7a10004-0000-4000-8000-000000000002';
const FAZENDA = 'c0000002-0000-4000-8000-000000000001';
const OUTRA_FAZENDA = 'c0000002-0000-4000-8000-000000000002';
const PASTO = 'c0000004-0000-4000-8000-000000000001';
const OUTRO_PASTO = 'c0000004-0000-4000-8000-000000000002';
const AGORA = '2026-12-02T15:00:00Z';
const CATEGORIAS = {
  garrote: { id: '5a000002-0000-4000-8000-000000000005', sexo: 'macho' as const, tecnica: false },
  vaca_com_cria: { id: '5a000002-0000-4000-8000-000000000013', sexo: 'femea' as const, tecnica: false },
  a_revisar: { id: '5a000002-0000-4000-8000-000000000099', sexo: null, tecnica: true },
};

const lote = (n: number, campos: Partial<LoteDeOrigem> = {}): LoteDeOrigem => ({
  id: `a7a10005-0000-4000-8000-${String(n).padStart(12, '0')}`,
  fazendaOrigemId: FAZENDA_ORIGEM,
  pastoOrigemId: PASTO_ORIGEM,
  nome: `Lote ${n}`,
  cabecas: 126,
  criadoEm: `2026-03-0${n}T12:00:00+00:00`,
  categoriaTexto: 'Garrote',
  categoriaCodigo: 'garrote',
  sexo: 'macho',
  pesoKg: 326,
  ...campos,
});

const ligacao = (tabelaOrigem: string, idOrigem: string, tabelaDestino: string, idDestino: string) => ({
  tabelaOrigem,
  idOrigem,
  tabelaDestino,
  idDestino,
});

const entrada = (
  lotes: LoteDeOrigem[],
  mudancas: Partial<EntradaDosLotes['destino']> = {},
): EntradaDosLotes => ({
  origem: {
    lotes,
    retiros: [
      { id: RETIRO_ORIGEM, fazendaOrigemId: FAZENDA_ORIGEM },
      { id: OUTRO_RETIRO_ORIGEM, fazendaOrigemId: OUTRA_FAZENDA_ORIGEM },
    ],
    pastos: [
      { id: PASTO_ORIGEM, retiroOrigemId: RETIRO_ORIGEM },
      { id: PASTO_DA_OUTRA_FAZENDA, retiroOrigemId: OUTRO_RETIRO_ORIGEM },
    ],
  },
  destino: {
    ligacoes: [
      ligacao('farms', FAZENDA_ORIGEM, 'fazenda', FAZENDA),
      ligacao('farms', OUTRA_FAZENDA_ORIGEM, 'fazenda', OUTRA_FAZENDA),
      ligacao('pastures', PASTO_ORIGEM, 'pasto', PASTO),
      ligacao('pastures', PASTO_DA_OUTRA_FAZENDA, 'pasto', OUTRO_PASTO),
    ],
    categorias: CATEGORIAS,
    ultimoCodigoPorFazenda: {},
    fusoPorFazenda: { [FAZENDA]: 'America/Sao_Paulo', [OUTRA_FAZENDA]: 'America/Cuiaba' },
    lotesComRevisao: [],
    ...mudancas,
  },
  autorId: AUTOR,
  gerarId: idDeterministico,
  agora: AGORA,
});

describe('D-822 · lote ativo vira lote no pasto de origem com código curto único na fazenda (#322)', () => {
  it('cria o lote no pasto de origem com L-0001, L-0002… na ordem de criação do app atual', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(2), lote(1)]));
    expect(plano.lotes.map(({ codigo, nome, localId, fazendaId }) => ({ codigo, nome, localId, fazendaId }))).toEqual([
      { codigo: 'L-0001', nome: 'Lote 1', localId: PASTO, fazendaId: FAZENDA },
      { codigo: 'L-0002', nome: 'Lote 2', localId: PASTO, fazendaId: FAZENDA },
    ]);
  });

  it('o código continua do último lote que a fazenda já tem no central', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1)], { ultimoCodigoPorFazenda: { [FAZENDA]: 41 } }));
    expect(plano.lotes[0].codigo).toBe('L-0042');
  });

  it('a numeração é por fazenda', () => {
    const plano = planejarImportacaoDosLotes(
      entrada([lote(1), lote(2, { fazendaOrigemId: OUTRA_FAZENDA_ORIGEM, pastoOrigemId: PASTO_DA_OUTRA_FAZENDA })]),
    );
    expect(plano.lotes.map((l) => `${l.fazendaId}:${l.codigo}`)).toEqual([`${FAZENDA}:L-0001`, `${OUTRA_FAZENDA}:L-0001`]);
  });

  it('D-707 · cada lote nasce de um evento lote_criado da migração, no dia da fazenda em que foi criado', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { criadoEm: '2026-03-02T02:00:00+00:00' })]));
    const [evento] = plano.eventos;
    expect(plano.lotes[0].eventoId).toBe(evento.id);
    expect(evento).toMatchObject({
      fazendaId: FAZENDA,
      diaFato: '2026-03-01',
      registradoEm: '2026-03-02T02:00:00+00:00',
      autorId: AUTOR,
      payload: {
        codigo: 'L-0001',
        nome: 'Lote 1',
        local_tipo: 'pasto',
        local_id: PASTO,
        origem: { sistema: 'app_atual', tabela: 'lots', id: lote(1).id },
      },
    });
    expect(evento.payload.composicao).toHaveLength(1);
    expect(evento.payload.composicao[0]).toMatchObject({ categoria_id: CATEGORIAS.garrote.id, cabecas: 126 });
  });

  it('lote arquivado não entra: a leitura só traz lotes sem arquivado_em', () => {
    expect(consultaDeLeitura('consultor@maxima.test')).toMatch(/FROM public\.lots l[\s\S]*WHERE l\.arquivado_em IS NULL/);
  });

  it('a gravação cria o evento com origem migracao antes do lote e confere C3 dentro da transação', () => {
    const lotes = planejarImportacaoDosLotes(entrada([lote(1)]));
    const sql = gravacaoDoPlano({
      plano: {
        clientes: [],
        fazendas: [],
        retiros: [],
        pastos: [],
        parametros: [],
        revisoesPendentes: [],
        ...lotes,
        suplementos: [],
        embalagens: [],
        insumos: [],
        formulas: [],
        versoesDeFormula: [],
        ingredientesDaFormula: [],
        suplementosAtuaisDeLote: [],
        usuarios: [],
        equipe: [],
        atribuicoes: [],
        revisoesDeConsultor: [],
        perfisResolvidos: [],
        foraDaImportacao: {
          retirosSemFazenda: 0,
          pastosSemRetiro: 0,
          ...lotes.foraDaImportacao,
          suplementosSemFazendaOuNome: 0,
          insumosSemFazendaOuNome: 0,
          inclusoesForaDaFormula: 0,
        },
      },
      execucao: { id: 'e', ambiente: 'local', executadaPor: AUTOR },
    });
    expect(sql).toMatch(/INSERT INTO central\.evento[\s\S]*'lote_criado'[\s\S]*'migracao'/);
    expect(sql.indexOf('INSERT INTO central.evento')).toBeLessThan(sql.indexOf('INSERT INTO central.lote '));
    expect(sql.indexOf('INSERT INTO central.lote ')).toBeLessThan(sql.indexOf('INSERT INTO central.lote_composicao'));
    expect(sql).toContain("RAISE EXCEPTION 'C3:");
  });
});

describe('D-061 · composição do lote: cabeças, categoria pelo de-para, sexo, era e peso', () => {
  it('cabeças = animal_count, categoria do de-para e sexo da origem', () => {
    const [composicao] = planejarImportacaoDosLotes(entrada([lote(1)])).composicoes;
    expect(composicao).toMatchObject({ cabecas: 126, categoriaId: CATEGORIAS.garrote.id, sexo: 'macho' });
  });

  it('D-830, D-835 · era estimada pela idade de referência da categoria, no mês da importação', () => {
    const [composicao] = planejarImportacaoDosLotes(entrada([lote(1)])).composicoes;
    expect(composicao).toMatchObject({ era: '2025-08-01', eraEstimada: true });
    expect(eraEstimada('2026-12-02', 'vaca_com_cria')).toBe('2021-12-01');
    expect(eraEstimada('2026-01-31', 'bezerro_mamando')).toBe('2025-08-01');
  });

  it('cabeças nulas ou negativas na origem viram zero, sem inventar animais', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { cabecas: null }), lote(2, { cabecas: -3 })]));
    expect(plano.composicoes.map((c) => c.cabecas)).toEqual([0, 0]);
  });

  it('sexo vem da origem; sem sexo, vem da categoria do de-para', () => {
    expect(sexoDaComposicao(' Femea ', 'macho')).toBe('femea');
    expect(sexoDaComposicao(null, 'femea')).toBe('femea');
    expect(sexoDaComposicao('indefinido', 'macho')).toBe('macho');
  });

  it('D-043 · sem sexo na origem e sem categoria, o sexo fica vazio em vez de inventado', () => {
    const [composicao] = planejarImportacaoDosLotes(
      entrada([lote(1, { categoriaTexto: null, categoriaCodigo: null, sexo: null })]),
    ).composicoes;
    expect(composicao).toMatchObject({ sexo: null, eraEstimada: true });
  });
});

describe('D-140, D-043 · peso importado e lote sem pesagem', () => {
  it('peso médio = average_weight_kg, com a data da importação no dia da fazenda e origem "app atual"', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { pesoKg: '271.3' })]));
    expect(plano.composicoes[0]).toMatchObject({ pesoMedioKg: 271.3, pesoData: '2026-12-02', pesoEstimado: true });
    expect(plano.eventos[0].payload.composicao[0]).toMatchObject({
      peso_medio_kg: 271.3,
      peso_data: '2026-12-02',
      peso_origem: 'app_atual',
    });
  });

  it('a data da importação é o dia da fazenda, não o dia em UTC', () => {
    expect(diaDaFazenda('2026-12-03T02:30:00Z', 'America/Sao_Paulo')).toBe('2026-12-02');
    expect(diaDaFazenda('2026-12-03T03:30:00Z', 'America/Cuiaba')).toBe('2026-12-02');
  });

  it('lote sem peso (nulo ou 0) fica sem peso e sem data, e o cálculo usa a UA da categoria como estimada', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { pesoKg: null }), lote(2, { pesoKg: 0 })]));
    for (const composicao of plano.composicoes) {
      expect(composicao).toMatchObject({ pesoMedioKg: null, pesoData: null, pesoEstimado: false });
    }
    expect(plano.eventos[0].payload.composicao[0].peso_origem).toBeNull();
    expect(pesoImportado(-5)).toBeNull();
    expect(pesoImportado(Number.NaN)).toBeNull();
  });
});

describe('D-830 · lote sem categoria ou com texto que não casa vai para a revisão', () => {
  it('entra com a linha técnica a_revisar e uma revisão pendente; cabeças e peso continuam na lotação', () => {
    const plano = planejarImportacaoDosLotes(
      entrada([lote(1, { categoriaTexto: 'Rebanho misto', categoriaCodigo: null, pesoKg: 324, cabecas: 20 })]),
    );
    expect(plano.composicoes[0]).toMatchObject({
      categoriaId: CATEGORIAS.a_revisar.id,
      cabecas: 20,
      pesoMedioKg: 324,
      era: '2024-12-01',
      eraEstimada: true,
    });
    expect(plano.revisoesDeLote).toEqual([
      {
        id: expect.any(String),
        fazendaId: FAZENDA,
        loteOrigemId: lote(1).id,
        motivo: 'categoria',
        textoOrigem: 'Rebanho misto',
        categoriaCodigo: null,
        sexo: 'macho',
        cabecas: 20,
      },
    ]);
  });

  it('texto ambíguo que o de-para manda para a_revisar ("Vaca") também vai para a revisão', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { categoriaTexto: 'Vaca', categoriaCodigo: CATEGORIA_A_REVISAR })]));
    expect(plano.composicoes[0].categoriaId).toBe(CATEGORIAS.a_revisar.id);
    expect(plano.revisoesDeLote.map((r) => r.motivo)).toEqual(['categoria']);
  });

  it('código do de-para que não existe na versão vigente das categorias vai para a_revisar', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { categoriaCodigo: 'categoria_extinta' })]));
    expect(plano.composicoes[0].categoriaId).toBe(CATEGORIAS.a_revisar.id);
  });

  it('lote com categoria casada não gera revisão', () => {
    expect(planejarImportacaoDosLotes(entrada([lote(1)])).revisoesDeLote).toEqual([]);
  });
});

describe('D-844 · lote ativo sem pasto não some: fica fora do lote e vai para a revisão do consultor', () => {
  it('sem pasto: não vira lote, conta as cabeças e abre revisão sem_local com a categoria sugerida', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { pastoOrigemId: null, cabecas: 1, categoriaCodigo: 'garrote' })]));
    expect(plano.lotes).toEqual([]);
    expect(plano.eventos).toEqual([]);
    expect(plano.foraDaImportacao).toEqual({ lotesSemFazenda: 0, lotesSemPasto: 1, cabecasSemPasto: 1 });
    expect(plano.revisoesDeLote).toEqual([
      expect.objectContaining({ motivo: 'sem_local', categoriaCodigo: 'garrote', cabecas: 1, fazendaId: FAZENDA }),
    ]);
  });

  it('pasto de outra fazenda também é tratado como sem local', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { pastoOrigemId: PASTO_DA_OUTRA_FAZENDA })]));
    expect(plano.lotes).toEqual([]);
    expect(plano.revisoesDeLote[0].motivo).toBe('sem_local');
  });

  it('lote de fazenda que não foi importada só é contado', () => {
    const plano = planejarImportacaoDosLotes(entrada([lote(1, { fazendaOrigemId: null })]));
    expect(plano.foraDaImportacao.lotesSemFazenda).toBe(1);
    expect(plano.revisoesDeLote).toEqual([]);
  });
});

describe('C10 · idempotência da importação dos lotes', () => {
  it('os ids são determinísticos: o mesmo lote de origem gera os mesmos ids', () => {
    const primeira = planejarImportacaoDosLotes(entrada([lote(1)]));
    const segunda = planejarImportacaoDosLotes(entrada([lote(1)]));
    expect(segunda.lotes).toEqual(primeira.lotes);
    expect(segunda.dePara.map((d) => d.tabelaDestino)).toEqual(['lote', 'evento', 'lote_composicao']);
  });

  it('lote já importado não é tocado de novo, e a categoria revisada pelo consultor é mantida', () => {
    const primeira = planejarImportacaoDosLotes(entrada([lote(1, { categoriaCodigo: null })]));
    const segunda = planejarImportacaoDosLotes(
      entrada([lote(1, { categoriaCodigo: null })], {
        ligacoes: [...entrada([]).destino.ligacoes, ...primeira.dePara],
        lotesComRevisao: [lote(1).id],
        ultimoCodigoPorFazenda: { [FAZENDA]: 1 },
      }),
    );
    expect(segunda).toMatchObject({ eventos: [], lotes: [], composicoes: [], revisoesDeLote: [], dePara: [] });
  });

  it('lote sem pasto com a revisão já aberta não abre outra', () => {
    const plano = planejarImportacaoDosLotes(
      entrada([lote(1, { pastoOrigemId: null })], { lotesComRevisao: [lote(1).id] }),
    );
    expect(plano.revisoesDeLote).toEqual([]);
    expect(plano.foraDaImportacao.lotesSemPasto).toBe(1);
  });
});

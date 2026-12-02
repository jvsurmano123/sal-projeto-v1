import { describe, it, expect } from 'vitest';
import {
  consumoDeReferencia,
  custoPorKg,
  inclusaoDaFormula,
  nomeDaEmbalagem,
  nomeLivre,
  pesoDoSaco,
  planejarImportacaoDaNutricao,
  tipoDoSuplemento,
  type EntradaDaNutricao,
  type InsumoDeOrigem,
  type LinhaDeFormulaDeOrigem,
  type SuplementoDeOrigem,
} from '../../scripts/importacao-app-atual/planejar-nutricao.mjs';
import { gravacaoDoPlano, consultaDeLeitura } from '../../scripts/importacao-app-atual/sql.mjs';
import { idDeterministico } from '../../scripts/importar-app-atual.mjs';

const AUTOR = '5eed0001-0000-4000-8000-000000000007';
const FAZENDA_ORIGEM = 'a7a10002-0000-4000-8000-000000000001';
const FAZENDA_SEM_SACO_ORIGEM = 'a7a10002-0000-4000-8000-000000000002';
const FAZENDA = 'c0000002-0000-4000-8000-000000000001';
const FAZENDA_SEM_SACO = 'c0000002-0000-4000-8000-000000000002';
const CATEGORIAS = {
  garrote: { id: '5a000002-0000-4000-8000-000000000005', sexo: 'macho' as const, tecnica: false },
  a_revisar: { id: '5a000002-0000-4000-8000-000000000099', sexo: null, tecnica: true },
};

const idDe = (tabela: number, n: number) => `a7a1${String(tabela).padStart(4, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;

const suplemento = (n: number, campos: Partial<SuplementoDeOrigem> = {}): SuplementoDeOrigem => ({
  id: idDe(6, n),
  fazendaOrigemId: FAZENDA_ORIGEM,
  nome: `Mineral ${n}`,
  consumoGDia: 80,
  criadoEm: '2026-01-10T16:00:00+00:00',
  ...campos,
});

const insumo = (n: number, campos: Partial<InsumoDeOrigem> = {}): InsumoDeOrigem => ({
  id: idDe(7, n),
  fazendaOrigemId: FAZENDA_ORIGEM,
  nome: `Insumo ${n}`,
  custoUnitario: 6500,
  criadoEm: '2026-01-10T16:00:00+00:00',
  ...campos,
});

const linha = (n: number, suplementoN: number, insumoN: number, inclusaoPct: number | null): LinhaDeFormulaDeOrigem => ({
  id: idDe(8, n),
  suplementoOrigemId: idDe(6, suplementoN),
  insumoOrigemId: idDe(7, insumoN),
  inclusaoPct,
});

type Origem = EntradaDaNutricao['origem'];

const entrada = (
  origem: Partial<Origem> = {},
  destino: Partial<EntradaDaNutricao['destino']> = {},
): EntradaDaNutricao => ({
  origem: {
    fazendas: [
      { id: FAZENDA_ORIGEM, pesoDoSacoKg: 30 },
      { id: FAZENDA_SEM_SACO_ORIGEM, pesoDoSacoKg: null },
    ],
    suplementos: [suplemento(1)],
    insumos: [insumo(1), insumo(2)],
    formulas: [linha(1, 1, 1, 60), linha(2, 1, 2, 40)],
    lotes: [],
    ...origem,
  },
  destino: {
    ligacoes: [
      { tabelaOrigem: 'farms', idOrigem: FAZENDA_ORIGEM, tabelaDestino: 'fazenda', idDestino: FAZENDA },
      { tabelaOrigem: 'farms', idOrigem: FAZENDA_SEM_SACO_ORIGEM, tabelaDestino: 'fazenda', idDestino: FAZENDA_SEM_SACO },
    ],
    categorias: CATEGORIAS,
    fusoPorFazenda: { [FAZENDA]: 'America/Sao_Paulo', [FAZENDA_SEM_SACO]: 'America/Cuiaba' },
    nomesDeSuplemento: {},
    nomesDeInsumo: {},
    lotesComSuplementoAtual: [],
    ...destino,
  },
  autorId: AUTOR,
  gerarId: idDeterministico,
});

describe('spec 0004 §3.4, D-304 · supplements vira suplemento (#323)', () => {
  it('consumption_g_day vira consumo_referencia_g inteiro', () => {
    expect(consumoDeReferencia(80)).toBe(80);
    expect(consumoDeReferencia(182.6)).toBe(183);
    expect(consumoDeReferencia('300')).toBe(300);
  });

  it('D-043 · consumo zero, vazio ou fora de 1 a 5.000 g fica sem consumo, nunca inventado', () => {
    expect(consumoDeReferencia(0)).toBeNull();
    expect(consumoDeReferencia(null)).toBeNull();
    expect(consumoDeReferencia(0.2)).toBeNull();
    expect(consumoDeReferencia(5001)).toBeNull();
  });

  it('o tipo vem do nome; sem palavra reconhecível fica sem tipo (a revisar)', () => {
    expect(tipoDoSuplemento('Mineral 80')).toBe('mineral');
    expect(tipoDoSuplemento('Proteinado 0,1%')).toBe('proteinado');
    expect(tipoDoSuplemento('Sal proteinado mineral')).toBe('proteinado');
    expect(tipoDoSuplemento('ENERGÉTICO seca')).toBe('energetico');
    expect(tipoDoSuplemento('Ração de cocho')).toBe('racao');
    expect(tipoDoSuplemento('Sal pronto da loja')).toBeNull();
  });

  it('cada suplemento vira um suplemento da fazenda importada, com id determinístico e de-para', () => {
    const plano = planejarImportacaoDaNutricao(entrada());
    expect(plano.suplementos).toEqual([
      {
        id: idDeterministico(`supplements:${idDe(6, 1)}:suplemento`),
        fazendaId: FAZENDA,
        nome: 'Mineral 1',
        tipo: 'mineral',
        consumoReferenciaG: 80,
      },
    ]);
    expect(plano.dePara.filter((d) => d.tabelaOrigem === 'supplements').map((d) => d.tabelaDestino)).toEqual([
      'suplemento',
      'embalagem',
      'formula',
      'formula_versao',
    ]);
  });

  it('nome que já existe ativo na fazenda ganha um sufixo, sem quebrar a unicidade', () => {
    const usados = new Set(['mineral 1']);
    expect(nomeLivre('Mineral 1', usados)).toBe('Mineral 1 (2)');
    expect(nomeLivre('MINERAL 1', usados)).toBe('MINERAL 1 (3)');
    const plano = planejarImportacaoDaNutricao(
      entrada(
        { suplementos: [suplemento(1), suplemento(2, { nome: 'mineral 1 ' })] },
        { nomesDeSuplemento: { [FAZENDA]: ['Sal da casa'] } },
      ),
    );
    expect(plano.suplementos.map((s) => s.nome)).toEqual(['Mineral 1', 'mineral 1 (2)']);
  });

  it('suplemento sem fazenda importada ou sem nome fica fora e é contado', () => {
    const plano = planejarImportacaoDaNutricao(
      entrada({ suplementos: [suplemento(1, { fazendaOrigemId: null }), suplemento(2, { nome: ' ' })], formulas: [] }),
    );
    expect(plano.suplementos).toEqual([]);
    expect(plano.foraDaImportacao.suplementosSemFazendaOuNome).toBe(2);
  });
});

describe('D-905 · o peso do saco da fazenda vira a embalagem de cada suplemento (#323)', () => {
  it('farms.bag_weight_kg vira a embalagem "Saco 30 kg" do suplemento', () => {
    const plano = planejarImportacaoDaNutricao(entrada());
    expect(plano.embalagens).toEqual([
      {
        id: idDeterministico(`supplements:${idDe(6, 1)}:embalagem`),
        fazendaId: FAZENDA,
        suplementoId: plano.suplementos[0].id,
        nome: 'Saco 30 kg',
        pesoKg: 30,
      },
    ]);
    expect(nomeDaEmbalagem(25.5)).toBe('Saco 25,5 kg');
  });

  it('P-07, D-921 · fazenda sem peso do saco fica sem embalagem, nunca com 30 kg', () => {
    const plano = planejarImportacaoDaNutricao(
      entrada({ suplementos: [suplemento(1, { fazendaOrigemId: FAZENDA_SEM_SACO_ORIGEM })], insumos: [], formulas: [] }),
    );
    expect(plano.suplementos).toHaveLength(1);
    expect(plano.embalagens).toEqual([]);
    expect(pesoDoSaco(null)).toBeNull();
    expect(pesoDoSaco(0)).toBeNull();
    expect(pesoDoSaco(-5)).toBeNull();
  });
});

describe('spec 0006 P-04, P-05 · supplement_ingredients vira insumo_fazenda em R$/kg (#323)', () => {
  it('PAN-14 · R$ 6.500,00/t vira R$ 6,50/kg', () => {
    expect(custoPorKg(6500)).toBe(6.5);
    expect(custoPorKg('4850')).toBe(4.85);
    expect(custoPorKg(1)).toBe(0.001);
  });

  it('D-921 · custo zero ou vazio fica "sem preço", nunca R$ 0', () => {
    expect(custoPorKg(0)).toBeNull();
    expect(custoPorKg(null)).toBeNull();
    expect(custoPorKg(0.01)).toBeNull();
  });

  it('cada insumo vira um insumo da fazenda com o custo convertido', () => {
    const plano = planejarImportacaoDaNutricao(entrada({ insumos: [insumo(1), insumo(2, { custoUnitario: 0 })] }));
    expect(plano.insumos).toEqual([
      {
        id: idDeterministico(`supplement_ingredients:${idDe(7, 1)}:insumo_fazenda`),
        fazendaId: FAZENDA,
        nome: 'Insumo 1',
        custoKg: 6.5,
      },
      expect.objectContaining({ nome: 'Insumo 2', custoKg: null }),
    ]);
  });

  it('insumo sem fazenda importada fica fora e é contado', () => {
    const plano = planejarImportacaoDaNutricao(entrada({ insumos: [insumo(1, { fazendaOrigemId: null })], formulas: [] }));
    expect(plano.insumos).toEqual([]);
    expect(plano.foraDaImportacao.insumosSemFazendaOuNome).toBe(1);
  });
});

describe('D-084 · supplement_formulas vira a fórmula v1 com as inclusões (#323)', () => {
  it('a fórmula ganha a versão 1, vigente desde o dia da fazenda em que o suplemento foi criado', () => {
    const plano = planejarImportacaoDaNutricao(entrada());
    expect(plano.formulas).toEqual([
      {
        id: idDeterministico(`supplements:${idDe(6, 1)}:formula`),
        fazendaId: FAZENDA,
        suplementoId: plano.suplementos[0].id,
      },
    ]);
    expect(plano.versoesDeFormula).toEqual([
      {
        id: idDeterministico(`supplements:${idDe(6, 1)}:formula_versao`),
        fazendaId: FAZENDA,
        formulaId: plano.formulas[0].id,
        vigenteDesde: '2026-01-10',
        autorId: AUTOR,
      },
    ]);
  });

  it('inclusion_pct ÷ 100 vira a inclusão em fração; o grams_per_head_day duplicado é descartado', () => {
    const plano = planejarImportacaoDaNutricao(entrada());
    expect(plano.ingredientesDaFormula.map(({ insumoId, inclusao }) => ({ insumoId, inclusao }))).toEqual([
      { insumoId: plano.insumos[0].id, inclusao: 0.6 },
      { insumoId: plano.insumos[1].id, inclusao: 0.4 },
    ]);
    expect(Object.keys(plano.ingredientesDaFormula[0]).sort()).toEqual([
      'fazendaId',
      'formulaVersaoId',
      'id',
      'inclusao',
      'insumoId',
    ]);
    expect(inclusaoDaFormula(12.5)).toBe(0.125);
  });

  it('inclusão zero, vazia, acima de 100% ou com insumo de outra fazenda fica fora e é contada', () => {
    expect(inclusaoDaFormula(0)).toBeNull();
    expect(inclusaoDaFormula(null)).toBeNull();
    expect(inclusaoDaFormula(120)).toBeNull();
    const plano = planejarImportacaoDaNutricao(
      entrada({
        insumos: [insumo(1), insumo(2), insumo(3, { fazendaOrigemId: FAZENDA_SEM_SACO_ORIGEM })],
        formulas: [linha(1, 1, 1, 100), linha(2, 1, 2, 0), linha(3, 1, 3, 10), linha(4, 9, 1, 10)],
      }),
    );
    expect(plano.ingredientesDaFormula).toHaveLength(1);
    expect(plano.foraDaImportacao.inclusoesForaDaFormula).toBe(3);
  });

  it('suplemento sem fórmula na origem fica sem fórmula', () => {
    const plano = planejarImportacaoDaNutricao(entrada({ formulas: [] }));
    expect(plano.formulas).toEqual([]);
    expect(plano.versoesDeFormula).toEqual([]);
  });
});

describe('spec 0006 P-02 · o suplemento atual de cada lote fica no migracao (#323)', () => {
  const LOTE_DESTINO = 'c0000005-0000-4000-8000-000000000001';
  const lote = (n: number, campos: Record<string, string | null> = {}) => ({
    id: idDe(5, n),
    fazendaOrigemId: FAZENDA_ORIGEM,
    suplementoOrigemId: idDe(6, 1),
    categoriaCodigo: 'garrote',
    ...campos,
  });
  const ligacaoDoLote = { tabelaOrigem: 'lots', idOrigem: idDe(5, 1), tabelaDestino: 'lote', idDestino: LOTE_DESTINO };

  it('lots.supplement_id e a categoria do lote ficam guardados, ligados ao lote importado', () => {
    const base = entrada();
    const plano = planejarImportacaoDaNutricao(
      entrada({ lotes: [lote(1)] }, { ligacoes: [...base.destino.ligacoes, ligacaoDoLote] }),
    );
    expect(plano.suplementosAtuaisDeLote).toEqual([
      {
        id: idDeterministico(`lots:${idDe(5, 1)}:suplemento_atual_lote`),
        fazendaId: FAZENDA,
        loteOrigemId: idDe(5, 1),
        loteId: LOTE_DESTINO,
        categoriaCodigo: 'garrote',
        suplementoId: plano.suplementos[0].id,
      },
    ]);
  });

  it('D-830 · lote a revisar fica sem categoria; lote sem pasto fica sem lote no central', () => {
    const plano = planejarImportacaoDaNutricao(entrada({ lotes: [lote(1, { categoriaCodigo: null }), lote(2, { categoriaCodigo: 'a_revisar' })] }));
    expect(plano.suplementosAtuaisDeLote.map((s) => [s.categoriaCodigo, s.loteId])).toEqual([
      [null, null],
      [null, null],
    ]);
  });

  it('lote sem suplemento, com suplemento de outra fazenda ou já guardado não entra', () => {
    const plano = planejarImportacaoDaNutricao(
      entrada(
        {
          lotes: [
            lote(1, { suplementoOrigemId: null }),
            lote(2, { fazendaOrigemId: FAZENDA_SEM_SACO_ORIGEM }),
            lote(3),
          ],
        },
        { lotesComSuplementoAtual: [idDe(5, 3)] },
      ),
    );
    expect(plano.suplementosAtuaisDeLote).toEqual([]);
  });
});

describe('C10 · idempotência da importação da nutrição (#323)', () => {
  it('com o de-para da primeira rodada, a segunda não cria nada', () => {
    const primeira = planejarImportacaoDaNutricao(entrada({ lotes: [] }));
    const base = entrada();
    const segunda = planejarImportacaoDaNutricao(
      entrada({}, { ligacoes: [...base.destino.ligacoes, ...primeira.dePara], nomesDeSuplemento: { [FAZENDA]: ['Mineral 1'] } }),
    );
    expect(segunda).toMatchObject({
      suplementos: [],
      embalagens: [],
      insumos: [],
      formulas: [],
      versoesDeFormula: [],
      ingredientesDaFormula: [],
      dePara: [],
    });
  });

  it('suplemento já importado sem fórmula ganha a fórmula quando ela aparece na origem, com o insumo já importado', () => {
    const primeira = planejarImportacaoDaNutricao(entrada({ formulas: [] }));
    const base = entrada();
    const segunda = planejarImportacaoDaNutricao(entrada({}, { ligacoes: [...base.destino.ligacoes, ...primeira.dePara] }));
    expect(segunda.suplementos).toEqual([]);
    expect(segunda.formulas).toHaveLength(1);
    expect(segunda.ingredientesDaFormula.map((i) => i.insumoId)).toEqual(primeira.insumos.map((i) => i.id));
  });
});

describe('a gravação da nutrição só escreve no central e no migracao e confere C1', () => {
  it('lê supplements, supplement_ingredients, supplement_formulas, bag_weight_kg e lots.supplement_id', () => {
    const sql = consultaDeLeitura('consultor@maxima.test');
    for (const trecho of [
      'FROM public.supplements s',
      'FROM public.supplement_ingredients i',
      'FROM public.supplement_formulas sf',
      'f.bag_weight_kg',
      'l.supplement_id',
    ]) {
      expect(sql).toContain(trecho);
    }
    expect(sql).not.toContain('grams_per_head_day');
  });

  it('grava suplemento, embalagem, insumo e fórmula v1 por importação e confere as contagens', () => {
    const nutricao = planejarImportacaoDaNutricao(entrada());
    const plano = {
      clientes: [],
      fazendas: [],
      retiros: [],
      pastos: [],
      parametros: [],
      revisoesPendentes: [],
      eventos: [],
      lotes: [],
      composicoes: [],
      revisoesDeLote: [],
      ...nutricao,
      usuarios: [],
      equipe: [],
      atribuicoes: [],
      revisoesDeConsultor: [],
      perfisResolvidos: [],
      foraDaImportacao: {
        retirosSemFazenda: 0,
        pastosSemRetiro: 0,
        lotesSemFazenda: 0,
        lotesSemPasto: 0,
        cabecasSemPasto: 0,
        ...nutricao.foraDaImportacao,
      },
    };
    const sql = gravacaoDoPlano({ plano, execucao: { id: 'e', ambiente: 'local', executadaPor: AUTOR } });
    for (const tabela of [
      'central.suplemento',
      'central.embalagem',
      'central.insumo_fazenda',
      'central.formula',
      'central.formula_versao',
      'central.formula_ingrediente',
      'migracao.suplemento_atual_lote',
    ]) {
      expect(sql).toContain(`INSERT INTO ${tabela} (`);
    }
    expect(sql).toContain("1, x.\"vigenteDesde\", 'importacao'");
    expect(sql).toContain("('supplement_formulas', 'formula_ingrediente')");
  });
});

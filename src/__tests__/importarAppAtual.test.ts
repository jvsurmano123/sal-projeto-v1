import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  FUSO_PROVISORIO,
  aeeFracaoDoPercentual,
  areaOficialDoPasto,
  forrageiraSugeridaDoPasto,
  planejarImportacaoDaEstrutura,
  type EntradaDoPlano,
  type PastoDeOrigem,
} from '../../scripts/importacao-app-atual/planejar-estrutura.mjs';
import { REF_DE_PRODUCAO, resolverDestino } from '../../scripts/importacao-app-atual/destino.mjs';
import { consultaDeLeitura, gravacaoDoPlano, literal } from '../../scripts/importacao-app-atual/sql.mjs';
import { idDeterministico, importarAppAtual, type ExecutorDoImportador } from '../../scripts/importar-app-atual.mjs';

const raiz = resolve(__dirname, '../..');
const URL_LOCAL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const AUTOR = '5eed0001-0000-4000-8000-000000000007';
const FAZENDA = 'a7a10002-0000-4000-8000-000000000001';
const RETIRO = 'a7a10003-0000-4000-8000-000000000001';
const FORRAGEIRAS = {
  braquiarao: 'f0000003-0000-4000-8000-000000000001',
  mombaca: 'f0000003-0000-4000-8000-000000000003',
};

const pasto = (n: number, campos: Partial<PastoDeOrigem> = {}): PastoDeOrigem => ({
  id: `a7a10004-0000-4000-8000-${String(n).padStart(12, '0')}`,
  retiroOrigemId: RETIRO,
  nome: `Pasto ${n}`,
  areaHa: 10.36,
  aeePct: 95,
  especieTexto: null,
  especieCodigo: null,
  tipoTexto: 'brachiaria_brizantha',
  tipoCodigo: 'braquiarao',
  ...campos,
});

const entrada = (mudancas: Partial<EntradaDoPlano['destino']> = {}, pastos = [pasto(1)]): EntradaDoPlano => ({
  origem: {
    fazendas: [{ id: FAZENDA, nome: 'Fazenda Exemplo' }],
    retiros: [{ id: RETIRO, fazendaOrigemId: FAZENDA, nome: 'Retiro Sede' }],
    pastos,
  },
  destino: { dePara: [], forrageiras: FORRAGEIRAS, revisoesDePasto: [], pastosComParametro: [], ...mudancas },
  autorId: AUTOR,
  gerarId: idDeterministico,
});

describe('spec 0004 §3.2 · mapeamento de farms, retiros e pastures para o central (#320)', () => {
  it('farms vira fazenda com o fuso provisório e retiros vira retiro da mesma fazenda', () => {
    const plano = planejarImportacaoDaEstrutura(entrada());
    expect(plano.fazendas).toEqual([
      { id: expect.any(String), clienteId: plano.clientes[0].id, nome: 'Fazenda Exemplo', fuso: FUSO_PROVISORIO },
    ]);
    expect(plano.retiros).toEqual([{ id: expect.any(String), fazendaId: plano.fazendas[0].id, nome: 'Retiro Sede' }]);
  });

  it('D-833 · cada fazenda importada ganha um cliente provisório com o nome da fazenda', () => {
    const plano = planejarImportacaoDaEstrutura(entrada());
    expect(plano.clientes).toEqual([{ id: expect.any(String), nome: 'Fazenda Exemplo' }]);
  });

  it('pastures vira pasto com total_area_ha em area_oficial_ha e pasto_parametro com effective_area_pct ÷ 100', () => {
    const plano = planejarImportacaoDaEstrutura(entrada());
    expect(plano.pastos[0]).toMatchObject({ nome: 'Pasto 1', areaOficialHa: 10.36, retiroId: plano.retiros[0].id });
    expect(plano.parametros).toEqual([
      {
        id: expect.any(String),
        fazendaId: plano.fazendas[0].id,
        pastoId: plano.pastos[0].id,
        forrageiraId: FORRAGEIRAS.braquiarao,
        aeeFracao: 0.95,
        autorId: AUTOR,
      },
    ]);
  });

  it.each([
    [85, 0.85],
    [100, 1],
    [33.333, 0.3333],
    [0, null],
    [-5, null],
    [120, null],
    [null, null],
  ])('D-043 · AEE de %s%% vira fração %s, sem inventar valor', (percentual, fracao) => {
    expect(aeeFracaoDoPercentual(percentual)).toBe(fracao);
  });

  it.each([
    [11.78, 11.78],
    [15.32345, 15.3235],
    [0, null],
    [null, null],
  ])('área de %s ha vira área oficial %s', (area, oficial) => {
    expect(areaOficialDoPasto(area)).toBe(oficial);
  });

  it('a espécie é mais específica que o tipo: espécie sem par não cai no tipo (Xaraés não vira Braquiarão)', () => {
    expect(
      forrageiraSugeridaDoPasto({
        especieTexto: 'Mombaça',
        especieCodigo: 'mombaca',
        tipoTexto: 'x',
        tipoCodigo: null,
      }),
    ).toBe('mombaca');
    expect(
      forrageiraSugeridaDoPasto({
        especieTexto: 'Xaraés',
        especieCodigo: null,
        tipoTexto: 'brachiaria_brizantha',
        tipoCodigo: 'braquiarao',
      }),
    ).toBeNull();
    expect(
      forrageiraSugeridaDoPasto({
        especieTexto: ' ',
        especieCodigo: null,
        tipoTexto: 'Braquiarão',
        tipoCodigo: 'braquiarao',
      }),
    ).toBe('braquiarao');
    expect(
      forrageiraSugeridaDoPasto({ especieTexto: null, especieCodigo: null, tipoTexto: null, tipoCodigo: null }),
    ).toBeNull();
  });
});

describe('D-830 · pasto sem forrageira mapeada vai para revisao_forrageira_pasto (#320)', () => {
  it('sem par no de-para: revisão pendente e nenhum parâmetro', () => {
    const plano = planejarImportacaoDaEstrutura(
      entrada({}, [pasto(9, { tipoTexto: 'capim_do_vizinho', tipoCodigo: null, especieTexto: 'Braquiarão do brejo' })]),
    );
    expect(plano.parametros).toEqual([]);
    expect(plano.revisoesPendentes).toEqual([
      {
        id: expect.any(String),
        fazendaId: plano.fazendas[0].id,
        pastoOrigemId: pasto(9).id,
        forrageiraCodigo: null,
        aeeFracao: 0.95,
      },
    ]);
  });

  it('sem AEE na origem: revisão pendente com a forrageira sugerida e a AEE vazia', () => {
    const plano = planejarImportacaoDaEstrutura(entrada({}, [pasto(38, { aeePct: null })]));
    expect(plano.parametros).toEqual([]);
    expect(plano.revisoesPendentes[0]).toMatchObject({ forrageiraCodigo: 'braquiarao', aeeFracao: null });
  });

  it('código do de-para fora do catálogo vigente também vai para revisão, sem sugestão', () => {
    const plano = planejarImportacaoDaEstrutura(entrada({ forrageiras: {} }));
    expect(plano.revisoesPendentes[0]).toMatchObject({ forrageiraCodigo: null });
  });

  it('revisão já pendente não é recriada', () => {
    const plano = planejarImportacaoDaEstrutura(
      entrada(
        {
          revisoesDePasto: [{ pastoOrigemId: pasto(1).id, forrageiraCodigo: null, aeeFracao: null, revisado: false }],
        },
        [pasto(1, { tipoCodigo: null })],
      ),
    );
    expect(plano.revisoesPendentes).toEqual([]);
    expect(plano.parametros).toEqual([]);
  });

  it('a revisão do consultor vale mais que o de-para e a origem, e gera o parâmetro', () => {
    const plano = planejarImportacaoDaEstrutura(
      entrada({
        revisoesDePasto: [{ pastoOrigemId: pasto(1).id, forrageiraCodigo: 'mombaca', aeeFracao: 0.7, revisado: true }],
      }),
    );
    expect(plano.parametros[0]).toMatchObject({ forrageiraId: FORRAGEIRAS.mombaca, aeeFracao: 0.7 });
  });

  it('revisão sem AEE usa a AEE da origem', () => {
    const plano = planejarImportacaoDaEstrutura(
      entrada({
        revisoesDePasto: [{ pastoOrigemId: pasto(1).id, forrageiraCodigo: 'mombaca', aeeFracao: null, revisado: true }],
      }),
    );
    expect(plano.parametros[0]).toMatchObject({ forrageiraId: FORRAGEIRAS.mombaca, aeeFracao: 0.95 });
  });
});

describe('C10 · idempotência e ajuste do consultor (#320)', () => {
  it('com o de-para da primeira rodada, a segunda não cria nada e mantém os ids', () => {
    const primeira = planejarImportacaoDaEstrutura(entrada());
    const segunda = planejarImportacaoDaEstrutura(
      entrada({ dePara: primeira.dePara, pastosComParametro: primeira.parametros.map((p) => p.pastoId) }),
    );
    expect(segunda).toEqual({
      clientes: [],
      fazendas: [],
      retiros: [],
      pastos: [],
      parametros: [],
      revisoesPendentes: [],
      dePara: [],
      foraDaImportacao: { retirosSemFazenda: 0, pastosSemRetiro: 0 },
    });
  });

  it('os ids são determinísticos: o mesmo app atual gera os mesmos ids num banco limpo', () => {
    expect(planejarImportacaoDaEstrutura(entrada())).toEqual(planejarImportacaoDaEstrutura(entrada()));
  });

  it('pasto que já tem parâmetro no central (ajuste do consultor) não ganha outro', () => {
    const primeira = planejarImportacaoDaEstrutura(entrada());
    const segunda = planejarImportacaoDaEstrutura(
      entrada({ dePara: primeira.dePara, pastosComParametro: [primeira.pastos[0].id] }, [pasto(1, { aeePct: 50 })]),
    );
    expect(segunda.parametros).toEqual([]);
    expect(segunda.revisoesPendentes).toEqual([]);
  });

  it('pasto novo na origem entra na fazenda e no retiro já importados', () => {
    const primeira = planejarImportacaoDaEstrutura(entrada());
    const segunda = planejarImportacaoDaEstrutura(entrada({ dePara: primeira.dePara }, [pasto(1), pasto(2)]));
    expect(segunda.fazendas).toEqual([]);
    expect(segunda.pastos).toEqual([expect.objectContaining({ nome: 'Pasto 2', retiroId: primeira.retiros[0].id })]);
  });

  it('retiro sem fazenda e pasto sem retiro ficam fora e são contados', () => {
    const base = entrada({}, [pasto(1, { retiroOrigemId: null })]);
    base.origem.retiros.push({ id: 'a7a10003-0000-4000-8000-000000000099', fazendaOrigemId: null, nome: 'Órfão' });
    const plano = planejarImportacaoDaEstrutura(base);
    expect(plano.foraDaImportacao).toEqual({ retirosSemFazenda: 1, pastosSemRetiro: 1 });
    expect(plano.pastos).toEqual([]);
  });

  it('o id determinístico é um uuid v5 estável', () => {
    const id = idDeterministico('farms:x:fazenda');
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(idDeterministico('farms:x:fazenda')).toBe(id);
    expect(idDeterministico('farms:y:fazenda')).not.toBe(id);
  });
});

describe('ENG-082 · a importação só roda em local ou homologação; produção só com a aprovação da #357', () => {
  it('banco local é aceito como ambiente local', () => {
    expect(resolverDestino(URL_LOCAL)).toMatchObject({ ok: true, ambiente: 'local' });
  });

  it.each([
    [
      'projeto na nuvem sem ambiente declarado',
      'postgresql://postgres:s@db.abcdefghijklmnopqrst.supabase.co:5432/postgres',
      {},
    ],
    [
      'homologação com outro projeto',
      'postgresql://postgres:s@db.abcdefghijklmnopqrst.supabase.co:5432/postgres',
      { IMPORTACAO_AMBIENTE: 'homologacao', IMPORTACAO_HOMOLOGACAO_REF: 'zzzzzzzzzzzzzzzzzzzz' },
    ],
    [
      'produção declarada como homologação',
      `postgresql://postgres:s@db.${REF_DE_PRODUCAO}.supabase.co:5432/postgres`,
      { IMPORTACAO_AMBIENTE: 'homologacao', IMPORTACAO_HOMOLOGACAO_REF: REF_DE_PRODUCAO },
    ],
    [
      'produção sem aprovação',
      `postgresql://postgres.${REF_DE_PRODUCAO}:s@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`,
      { IMPORTACAO_AMBIENTE: 'producao' },
    ],
    [
      'produção com aprovação fora da issue #357',
      `postgresql://postgres.${REF_DE_PRODUCAO}:s@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`,
      {
        IMPORTACAO_AMBIENTE: 'producao',
        IMPORTACAO_APROVACAO: 'https://github.com/jvsurmano123/sal-projeto-v1/issues/320#issuecomment-1',
      },
    ],
    [
      'servidor desconhecido',
      'postgresql://postgres:s@banco.exemplo.com:5432/postgres',
      { IMPORTACAO_AMBIENTE: 'homologacao' },
    ],
    [
      'host trocado por parâmetro',
      'postgresql://postgres:s@db.abcdefghijklmnopqrst.supabase.co:5432/postgres?host=127.0.0.1',
      { IMPORTACAO_AMBIENTE: 'homologacao', IMPORTACAO_HOMOLOGACAO_REF: 'abcdefghijklmnopqrst' },
    ],
  ])('recusa %s', (_caso, url, ambiente) => {
    expect(resolverDestino(url, ambiente)).toMatchObject({ ok: false });
  });

  it('homologação declarada com o mesmo projeto da URL é aceita, com SSL', () => {
    expect(
      resolverDestino('postgresql://postgres:s@db.abcdefghijklmnopqrst.supabase.co:5432/postgres', {
        IMPORTACAO_AMBIENTE: 'homologacao',
        IMPORTACAO_HOMOLOGACAO_REF: 'abcdefghijklmnopqrst',
      }),
    ).toMatchObject({ ok: true, ambiente: 'homologacao', conexao: { ssl: true } });
  });

  it('produção só com o link da aprovação do dono na issue #357', () => {
    const aprovacao = 'https://github.com/jvsurmano123/sal-projeto-v1/issues/357#issuecomment-123456';
    expect(
      resolverDestino(`postgresql://postgres.${REF_DE_PRODUCAO}:s@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`, {
        IMPORTACAO_AMBIENTE: 'producao',
        IMPORTACAO_APROVACAO: aprovacao,
      }),
    ).toMatchObject({ ok: true, ambiente: 'producao', aprovacao });
  });

  it('recusado, o importador não executa nada', () => {
    const chamadas: string[] = [];
    const resultado = importarAppAtual({
      url: 'postgresql://postgres:s@db.abcdefghijklmnopqrst.supabase.co:5432/postgres',
      ambiente: { IMPORTACAO_AUTOR_EMAIL: 'consultor@maxima.test' },
      executar: (programa) => {
        chamadas.push(programa);
        return { status: 0 };
      },
    });
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toMatch(/^recusado: /);
    expect(chamadas).toEqual([]);
  });

  it('exige o autor da importação antes de ler qualquer coisa', () => {
    const chamadas: string[] = [];
    const resultado = importarAppAtual({
      url: URL_LOCAL,
      executar: (programa) => {
        chamadas.push(programa);
        return { status: 0 };
      },
    });
    expect(resultado.erro).toMatch(/IMPORTACAO_AUTOR_EMAIL/);
    expect(chamadas).toEqual([]);
  });
});

describe('nunca escreve no public e o log não tem dado pessoal (ENG-112)', () => {
  const lido = {
    autorId: AUTOR,
    fazendas: [{ id: FAZENDA, nome: "Sítio d'Água" }],
    retiros: [{ id: RETIRO, fazendaOrigemId: FAZENDA, nome: 'Retiro Sede' }],
    pastos: [pasto(1)],
    dePara: [],
    forrageiras: FORRAGEIRAS,
    revisoesDePasto: [],
    pastosComParametro: [],
    lotes: [],
    categorias: {},
    ultimoCodigoPorFazenda: {},
    fusoPorFazenda: {},
    lotesComRevisao: [],
    suplementos: [],
    insumos: [],
    formulas: [],
    nomesDeSuplemento: {},
    nomesDeInsumo: {},
    lotesComSuplementoAtual: [],
    consultores: [],
    clientePorFazenda: {},
    responsaveisPorCliente: {},
    revisoesDeConsultor: [],
  };

  const simular = (statusDaGravacao: number) => {
    const entradas: string[] = [];
    const executar: ExecutorDoImportador = (programa, _argumentos, opcoes) => {
      if (programa === 'psql' && opcoes.input === undefined) return { status: 0 };
      entradas.push(opcoes.input ?? '');
      if (entradas.length === 1) return { status: 0, stdout: JSON.stringify(lido) };
      if (entradas.length === 2) {
        return { status: statusDaGravacao, stdout: JSON.stringify({ origem: {}, importados: {}, criados: {} }) };
      }
      return { status: 0, stdout: '' };
    };
    const resultado = importarAppAtual({
      url: URL_LOCAL,
      ambiente: { IMPORTACAO_AUTOR_EMAIL: 'consultor@maxima.test' },
      executar,
    });
    return { resultado, entradas };
  };

  it('lê numa transação só de leitura e grava só no central e no migracao', () => {
    const { resultado, entradas } = simular(0);
    expect(resultado.ok).toBe(true);
    expect(entradas[0]).toMatch(/^SET TRANSACTION READ ONLY;/);
    expect(entradas[1]).not.toMatch(/(INSERT INTO|UPDATE|DELETE FROM|TRUNCATE|ALTER TABLE)\s+public\./i);
    expect([...entradas[1].matchAll(/(?:INSERT INTO|UPDATE)\s+([a-z_]+)\./g)].map((m) => m[1])).toEqual(
      expect.arrayContaining(['central', 'migracao']),
    );
    expect(new Set([...entradas[1].matchAll(/(?:INSERT INTO|UPDATE)\s+([a-z_]+)\./g)].map((m) => m[1]))).toEqual(
      new Set(['central', 'migracao']),
    );
  });

  it('texto com aspas da origem não quebra o SQL', () => {
    expect(literal("Sítio d'Água")).toBe("'Sítio d''Água'");
    expect(consultaDeLeitura("o'brien@maxima.test")).toContain("'o''brien@maxima.test'");
  });

  it('falha na gravação registra a execução como falhou, sem detalhes da origem na mensagem', () => {
    const { resultado, entradas } = simular(3);
    expect(resultado).toEqual({ ok: false, erro: 'a gravação falhou em 127.0.0.1:54322/postgres e foi desfeita.' });
    expect(entradas[2]).toMatch(/'falhou'/);
    expect(entradas[2]).not.toContain('Sítio');
  });

  it('a gravação confere C1 dentro da transação e guarda as contagens na execução', () => {
    const estrutura = planejarImportacaoDaEstrutura(entrada());
    const plano = {
      ...estrutura,
      eventos: [],
      lotes: [],
      composicoes: [],
      revisoesDeLote: [],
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
        ...estrutura.foraDaImportacao,
        lotesSemFazenda: 0,
        lotesSemPasto: 0,
        cabecasSemPasto: 0,
        suplementosSemFazendaOuNome: 0,
        insumosSemFazendaOuNome: 0,
        inclusoesForaDaFormula: 0,
      },
    };
    const sql = gravacaoDoPlano({ plano, execucao: { id: 'e', ambiente: 'local', executadaPor: AUTOR } });
    expect(sql).toContain("RAISE EXCEPTION 'C1:");
    expect(sql).toContain("situacao = 'concluida'");
  });

  it('o comando pnpm importar:app-atual aponta para o script', () => {
    const pkg = JSON.parse(readFileSync(resolve(raiz, 'package.json'), 'utf8'));
    expect(pkg.scripts['importar:app-atual']).toBe('node scripts/importar-app-atual.mjs');
  });
});

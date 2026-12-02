import { describe, it, expect } from 'vitest';
import {
  conferirImportacao,
  consultaDaConferencia,
  type LeituraDaConferencia,
} from '../../scripts/importacao-app-atual/conferir.mjs';
import { escreverRelatorio, montarPendencias } from '../../scripts/importacao-app-atual/relatorio.mjs';
import { conferirImportacaoDoAppAtual } from '../../scripts/conferir-importacao.mjs';
import type { ExecutorDoImportador } from '../../scripts/importar-app-atual.mjs';

const URL_LOCAL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const EXEMPLO = 'b0000001-0000-4000-8000-000000000001';
const BOA_VISTA = 'b0000001-0000-4000-8000-000000000002';
const AGORA = '2026-12-02T15:00:00Z';

const execucao = (criados: Record<string, number> = { lotes: 0, pastos: 0 }) => ({
  importados: { farms: 2, retiros: 2, pastures: 5, lots: 3 },
  criados,
  cabecas: { origem: 128, importadas: 127, sem_pasto: 1 },
});

const leitura = (mudancas: Partial<LeituraDaConferencia> = {}): LeituraDaConferencia => ({
  estrutura: [
    { tabela: 'fazendas', origem: 2, importados: 2 },
    { tabela: 'retiros', origem: 2, importados: 2 },
    { tabela: 'pastos', origem: 5, importados: 5 },
  ],
  cabecasPorFazenda: [
    { fazendaId: EXEMPLO, origem: 126, importadas: 126, emRevisaoSemPasto: 0 },
    { fazendaId: BOA_VISTA, origem: 2, importadas: 1, emRevisaoSemPasto: 1 },
  ],
  lotes: [
    { fazendaId: EXEMPLO, codigo: 'L-0001', nome: 'Garrotes Nelore', origem: 106, composicao: 106, evento: 106 },
    { fazendaId: EXEMPLO, codigo: 'L-0002', nome: 'Rebanho misto', origem: 20, composicao: 20, evento: 20 },
    { fazendaId: BOA_VISTA, codigo: 'L-0001', nome: 'Vacas paridas', origem: 1, composicao: 1, evento: 1 },
  ],
  integridade: { lotesAtivosSemComposicao: 0, registrosSemFazenda: 0, eventosNoFuturo: 0 },
  execucoes: [execucao(), execucao({ lotes: 3, pastos: 5 })],
  foraDaImportacao: { retirosSemFazenda: 0, pastosSemRetiro: 2, lotesSemFazenda: 0 },
  fazendas: [
    {
      id: EXEMPLO,
      nome: 'Fazenda Exemplo',
      pesoDoSacoKg: 30,
      retiros: 1,
      pastos: 3,
      lotes: 2,
      cabecas: 126,
      suplementos: 2,
      suplementosSemEmbalagem: 0,
      insumos: 3,
      lotesArquivados: 0,
    },
    {
      id: BOA_VISTA,
      nome: 'Sítio Boa Vista',
      pesoDoSacoKg: null,
      retiros: 1,
      pastos: 2,
      lotes: 1,
      cabecas: 1,
      suplementos: 1,
      suplementosSemEmbalagem: 1,
      insumos: 1,
      lotesArquivados: 1,
    },
  ],
  lotesSemCategoria: [
    { fazendaId: EXEMPLO, codigo: 'L-0002', nome: 'Rebanho misto', cabecas: 20, categoriaNoAppAtual: null },
  ],
  lotesSemPasto: [{ fazendaId: BOA_VISTA, nome: 'Touro emprestado', cabecas: 1 }],
  pastosSemForrageira: [
    {
      fazendaId: EXEMPLO,
      nome: 'Buriti',
      retiro: 'Retiro Sede',
      capimNoAppAtual: 'Braquiarão do brejo',
      forrageiraSugerida: null,
      temAee: true,
    },
    {
      fazendaId: BOA_VISTA,
      nome: 'Pasto do Rio',
      retiro: 'Retiro Único',
      capimNoAppAtual: 'Braquiarão',
      forrageiraSugerida: 'braquiarao',
      temAee: false,
    },
  ],
  insumosSemCusto: [{ fazendaId: EXEMPLO, nome: 'Calcário calcítico' }],
  suplementosSemTipo: [{ fazendaId: BOA_VISTA, nome: 'Sal pronto da loja' }],
  consultoresEmRevisao: [
    { fazendaId: EXEMPLO, motivo: 'varios_na_fazenda', total: 2 },
    { fazendaId: null, motivo: 'sem_fazenda', total: 1 },
  ],
  ...mudancas,
});

const conferencia = (lido: LeituraDaConferencia, codigo: string) =>
  conferirImportacao(lido).find((resultado) => resultado.codigo === codigo);

describe('spec 0004 §6 · conferências automáticas da importação (#324)', () => {
  it('com a importação batendo, C1, C2, C3, C9 e C10 passam nessa ordem', () => {
    expect(conferirImportacao(leitura()).map((c) => [c.codigo, c.ok])).toEqual([
      ['C1', true],
      ['C2', true],
      ['C3', true],
      ['C9', true],
      ['C10', true],
    ]);
  });

  it('C1 · falha quando os pastos importados não batem com a origem e diz qual tabela', () => {
    const resultado = conferencia(
      leitura({
        estrutura: [
          { tabela: 'fazendas', origem: 2, importados: 2 },
          { tabela: 'retiros', origem: 2, importados: 2 },
          { tabela: 'pastos', origem: 5, importados: 4 },
        ],
      }),
      'C1',
    );
    expect(resultado).toMatchObject({ ok: false, divergencias: ['pastos: 4 no central, 5 na origem'] });
  });

  it('C2 · lote ativo sem pasto e sem revisão some das cabeças da fazenda e derruba a conferência (D-844)', () => {
    const resultado = conferencia(
      leitura({
        cabecasPorFazenda: [{ fazendaId: BOA_VISTA, origem: 2, importadas: 1, emRevisaoSemPasto: 0 }],
      }),
      'C2',
    );
    expect(resultado).toMatchObject({
      ok: false,
      detalhe: '0 de 1 fazendas batem',
      divergencias: ['Sítio Boa Vista: 1 importadas + 0 sem pasto, 2 na origem'],
    });
  });

  it.each([
    ['a composição', { composicao: 105, evento: 106 }],
    ['o lote_criado', { composicao: 106, evento: 105 }],
    ['a composição vazia', { composicao: null, evento: 106 }],
  ])('C3 · falha quando %s do lote não bate com animal_count', (_caso, cabecas) => {
    const resultado = conferencia(
      leitura({
        lotes: [{ fazendaId: EXEMPLO, codigo: 'L-0001', nome: 'Garrotes Nelore', origem: 106, ...cabecas }],
      }),
      'C3',
    );
    expect(resultado?.ok).toBe(false);
    expect(resultado?.divergencias[0]).toMatch(/^Fazenda Exemplo · L-0001 Garrotes Nelore: /);
  });

  it.each([
    ['lote ativo sem composição', { lotesAtivosSemComposicao: 1, registrosSemFazenda: 0, eventosNoFuturo: 0 }],
    ['registro sem fazenda', { lotesAtivosSemComposicao: 0, registrosSemFazenda: 1, eventosNoFuturo: 0 }],
    ['dia de fato no futuro', { lotesAtivosSemComposicao: 0, registrosSemFazenda: 0, eventosNoFuturo: 1 }],
  ])('C9 · falha com %s', (_caso, integridade) => {
    expect(conferencia(leitura({ integridade }), 'C9')?.ok).toBe(false);
  });

  it('C10 · com uma execução só, falha e pede para rodar a importação duas vezes', () => {
    expect(conferencia(leitura({ execucoes: [execucao({ lotes: 3 })] }), 'C10')).toMatchObject({
      ok: false,
      detalhe: '1 execução concluída; rode a importação duas vezes antes de conferir',
    });
  });

  it('C10 · falha quando a última execução ainda criou registros', () => {
    expect(conferencia(leitura({ execucoes: [execucao({ lotes: 1 }), execucao()] }), 'C10')?.ok).toBe(false);
  });

  it('C10 · falha quando as contagens importadas mudaram entre as duas execuções', () => {
    const anterior = { ...execucao(), importados: { farms: 2, retiros: 2, pastures: 4, lots: 3 } };
    expect(conferencia(leitura({ execucoes: [execucao(), anterior] }), 'C10')?.ok).toBe(false);
  });

  it('C10 · a ordem das chaves no JSON das contagens não muda o resultado', () => {
    const anterior = { ...execucao(), importados: { lots: 3, pastures: 5, retiros: 2, farms: 2 } };
    expect(conferencia(leitura({ execucoes: [execucao(), anterior] }), 'C10')?.ok).toBe(true);
  });

  it('a consulta só lê: transação de leitura e nenhuma escrita', () => {
    const sql = consultaDaConferencia();
    expect(sql).toMatch(/^SET TRANSACTION READ ONLY;/);
    expect(sql).not.toMatch(/\b(INSERT INTO|UPDATE|DELETE FROM|TRUNCATE|ALTER TABLE)\b/i);
  });
});

describe('#324 · relatório de pendências da importação em markdown, por fazenda', () => {
  const relatorio = (lido = leitura()) =>
    escreverRelatorio({
      conferencias: conferirImportacao(lido),
      pendencias: montarPendencias(lido),
      ambiente: 'local',
      agora: AGORA,
    });

  it('conta as pendências de cada fazenda: lotes, pastos, peso do saco, insumos, suplementos e consultores', () => {
    const pendencias = montarPendencias(leitura());
    expect(pendencias.fazendas.map((f) => [f.fazenda.nome, f.total])).toEqual([
      ['Fazenda Exemplo', 5],
      ['Sítio Boa Vista', 4],
    ]);
    expect(pendencias.total).toBe(9);
  });

  it('D-830 · lista o lote sem categoria com o código, o nome, as cabeças e a categoria do app atual', () => {
    expect(relatorio()).toContain('| L-0002 | Rebanho misto | 20 | em branco | escolher categoria, sexo e era |');
  });

  it('D-830, D-043 · lista o pasto sem forrageira com o retiro, o capim do app atual e o motivo', () => {
    const texto = relatorio();
    expect(texto).toContain(
      '| Buriti | Retiro Sede | Braquiarão do brejo | capim sem par no catálogo: escolher a forrageira |',
    );
    expect(texto).toContain('| Pasto do Rio | Retiro Único | Braquiarão | sem AEE no app atual: informar a AEE |');
  });

  it('D-905, D-921 · aponta a fazenda sem peso do saco no resumo e na seção dela', () => {
    const texto = relatorio();
    expect(texto).toContain('| Sítio Boa Vista | 0 | 1 | 1 | falta | 0 | 4 |');
    expect(texto).toContain('1 suplemento ficou sem embalagem');
  });

  it('P-05 · lista o insumo sem custo, e D-844 o lote sem pasto com as cabeças', () => {
    const texto = relatorio();
    expect(texto).toContain('| Calcário calcítico | sem custo no app atual: informar o R$/kg |');
    expect(texto).toContain('| Touro emprestado | 1 | sem pasto na origem: escolher o pasto |');
  });

  it('diz o que entrou e o que ficou fora de cada fazenda, e o que ficou fora de qualquer fazenda', () => {
    const texto = relatorio();
    expect(texto).toContain(
      '- **Entrou:** 1 retiro · 2 pastos · 1 lote ativo · 1 cabeça · 1 suplemento · 1 insumo',
    );
    expect(texto).toContain('- **Ficou fora:** 1 lote arquivado no app atual (não entra)');
    expect(texto).toContain('- 2 pastos sem retiro');
    expect(texto).toContain('- 1 perfil controller em revisão: controller sem fazenda');
  });

  it('D-924 · dois controllers na mesma fazenda aparecem como revisão do dono, sem nome de pessoa', () => {
    expect(relatorio()).toContain('- 2 perfis: mais de um controller na fazenda: o dono escolhe o responsável');
  });

  it('fazenda sem pendência diz que pode entrar no núcleo', () => {
    const lido = leitura({
      lotesSemCategoria: [],
      pastosSemForrageira: [],
      insumosSemCusto: [],
      consultoresEmRevisao: [],
    });
    expect(relatorio(lido)).toContain('- **Espera revisão:** nada; a fazenda pode entrar no núcleo');
  });

  it('traz as conferências no topo e aponta as que falharam', () => {
    const texto = relatorio(leitura({ execucoes: [] }));
    expect(texto).toContain('**Conferências que falharam: C10.**');
    expect(texto).toContain('| C10 · duas execuções seguidas iguais');
  });

  it('nome com barra vertical não quebra a tabela do markdown', () => {
    const lido = leitura({ insumosSemCusto: [{ fazendaId: EXEMPLO, nome: 'Milho | moído' }] });
    expect(relatorio(lido)).toContain('| Milho \\| moído | sem custo no app atual: informar o R$/kg |');
  });

  it('a data do relatório sai no horário de Brasília', () => {
    expect(relatorio()).toContain('gerado em 02/12/2026, 12:00 (horário de Brasília)');
  });
});

describe('#324 · pnpm importar:conferir', () => {
  const simular = (lido: unknown, status = 0) => {
    const entradas: string[] = [];
    const executar: ExecutorDoImportador = (programa, _argumentos, opcoes) => {
      if (programa === 'psql' && opcoes.input === undefined) return { status: 0 };
      entradas.push(opcoes.input ?? '');
      return { status, stdout: JSON.stringify(lido) };
    };
    return { resultado: conferirImportacaoDoAppAtual({ url: URL_LOCAL, executar, agora: AGORA }), entradas };
  };

  it('com tudo batendo, devolve ok e o relatório', () => {
    const { resultado, entradas } = simular(leitura());
    expect(resultado).toMatchObject({ ok: true, ambiente: 'local', pendencias: { total: 9, fazendas: 2 } });
    expect(resultado.erro).toBeUndefined();
    expect(entradas).toHaveLength(1);
  });

  it('falha de qualquer conferência devolve erro com o nome dela', () => {
    const { resultado } = simular(
      leitura({
        execucoes: [execucao()],
        integridade: { lotesAtivosSemComposicao: 1, registrosSemFazenda: 0, eventosNoFuturo: 0 },
      }),
    );
    expect(resultado).toMatchObject({ ok: false, erro: 'conferência falhou: C9, C10' });
    expect(resultado.conferencias).toHaveLength(5);
  });

  it('ENG-112 · o detalhe das conferências que vai para o terminal não tem nome de fazenda nem de lote', () => {
    const { resultado } = simular(
      leitura({
        cabecasPorFazenda: [{ fazendaId: BOA_VISTA, origem: 2, importadas: 1, emRevisaoSemPasto: 0 }],
      }),
    );
    const detalhes = (resultado.conferencias ?? []).map((c) => `${c.nome} ${c.detalhe}`).join('\n');
    expect(detalhes).not.toMatch(/Boa Vista|Exemplo|Garrotes|Rebanho/);
  });

  it('recusa banco que não é local nem homologação, sem executar nada', () => {
    const chamadas: string[] = [];
    const resultado = conferirImportacaoDoAppAtual({
      url: 'postgresql://postgres:s@db.abcdefghijklmnopqrst.supabase.co:5432/postgres',
      executar: (programa) => {
        chamadas.push(programa);
        return { status: 0 };
      },
    });
    expect(resultado.erro).toMatch(/^recusado: /);
    expect(chamadas).toEqual([]);
  });

  it('leitura que falha no banco devolve erro sem repassar a mensagem do banco', () => {
    const { resultado } = simular('relation "public.lots" does not exist', 1);
    expect(resultado).toEqual({ ok: false, erro: 'a leitura da importação falhou em 127.0.0.1:54322/postgres.' });
  });
});

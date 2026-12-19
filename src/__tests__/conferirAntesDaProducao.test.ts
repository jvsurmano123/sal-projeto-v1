import { describe, expect, it } from 'vitest';
import { CONFERENCIAS, conferirAntesDaProducao } from '../../scripts/conferir-antes-da-producao.mjs';
import type { ExecutorDoImportador } from '../../scripts/importar-app-atual.mjs';

const URL_LOCAL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const URL_DE_PRODUCAO =
  'postgresql://postgres.ayilvxvjutisbaukhmyw:senha@aws-0-us-west-2.pooler.supabase.com:5432/postgres';
const PIPELINE_DA_MAIN = {
  MIGRATIONS_AMBIENTE: 'producao',
  SUPABASE_PROJECT_REF: 'ayilvxvjutisbaukhmyw',
  GITHUB_ACTIONS: 'true',
  GITHUB_REF: 'refs/heads/main',
  MIGRATIONS_EXECUCAO: 'https://github.com/jvsurmano123/sal-projeto-v1/actions/runs/123456',
};

type Banco = { tabelas: ReadonlyArray<string>; kmDuplicado?: number; alertasFuturos?: number; falhar?: boolean };

function bancoSimulado({ tabelas, kmDuplicado = 0, alertasFuturos = 0, falhar = false }: Banco) {
  const entradas: string[] = [];
  const executar: ExecutorDoImportador = (programa, _argumentos, opcoes) => {
    if (opcoes.input === undefined) return { status: programa === 'psql' ? 0 : 1 };
    entradas.push(opcoes.input);
    if (falhar) return { status: 3, stdout: '' };
    const regclass = /to_regclass\('([\w.]+)'\)/.exec(opcoes.input);
    if (regclass !== null) return { status: 0, stdout: tabelas.includes(regclass[1]) ? 't' : 'f' };
    if (opcoes.input.includes('despesa_do_consultor')) return { status: 0, stdout: String(kmDuplicado) };
    if (opcoes.input.includes('padrao_versao')) return { status: 0, stdout: String(alertasFuturos) };
    return { status: 0, stdout: '' };
  };
  return { executar, entradas };
}

const AMBAS = ['central.despesa_do_consultor', 'central.padrao_versao'];

describe('checklist da publicação · conferências só de leitura antes da produção', () => {
  it('passa quando não há km duplicado nem alertas com vigência futura', () => {
    const banco = bancoSimulado({ tabelas: AMBAS });
    const resultado = conferirAntesDaProducao({ url: URL_DE_PRODUCAO, ambiente: PIPELINE_DA_MAIN, executar: banco.executar });
    expect(resultado.ok).toBe(true);
    expect(resultado.resultados.map((item) => item.contagem)).toEqual([0, 0]);
  });

  it('barra com km duplicado, citando o índice único, sem mostrar dados', () => {
    const banco = bancoSimulado({ tabelas: AMBAS, kmDuplicado: 2 });
    const resultado = conferirAntesDaProducao({ url: URL_DE_PRODUCAO, ambiente: PIPELINE_DA_MAIN, executar: banco.executar });
    expect(resultado.ok).toBe(false);
    expect(resultado.resultados[0].erro).toMatch(/^2 visita\(s\) com mais de uma despesa de km/);
    expect(resultado.resultados[0].erro).toContain('#590');
    expect(resultado.resultados[1].ok).toBe(true);
  });

  it('barra com alertas publicados de vigência futura', () => {
    const banco = bancoSimulado({ tabelas: AMBAS, alertasFuturos: 1 });
    const resultado = conferirAntesDaProducao({ url: URL_DE_PRODUCAO, ambiente: PIPELINE_DA_MAIN, executar: banco.executar });
    expect(resultado.ok).toBe(false);
    expect(resultado.resultados[1].erro).toMatch(/vigência futura/);
  });

  it('passa quando a tabela ainda não existe, sem rodar a contagem', () => {
    const banco = bancoSimulado({ tabelas: [] });
    const resultado = conferirAntesDaProducao({ url: URL_DE_PRODUCAO, ambiente: PIPELINE_DA_MAIN, executar: banco.executar });
    expect(resultado.ok).toBe(true);
    expect(resultado.resultados.every((item) => item.tabelaExiste === false)).toBe(true);
    expect(banco.entradas.every((sql) => sql.includes('to_regclass'))).toBe(true);
  });

  it('falha do psql barra a publicação', () => {
    const banco = bancoSimulado({ tabelas: AMBAS, falhar: true });
    expect(conferirAntesDaProducao({ url: URL_LOCAL, executar: banco.executar }).ok).toBe(false);
  });

  it('toda consulta roda numa transação só de leitura e só devolve contagem', () => {
    const banco = bancoSimulado({ tabelas: AMBAS });
    conferirAntesDaProducao({ url: URL_DE_PRODUCAO, ambiente: PIPELINE_DA_MAIN, executar: banco.executar });
    expect(banco.entradas).toHaveLength(4);
    for (const sql of banco.entradas) {
      expect(sql.startsWith('SET TRANSACTION READ ONLY;')).toBe(true);
      expect(sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|ALTER|DROP|CREATE)\b/i);
    }
    for (const conferencia of CONFERENCIAS) expect(conferencia.contagem).toMatch(/^SELECT count\(\*\) FROM/);
  });

  it('a produção só é lida pelo pipeline da main', () => {
    const banco = bancoSimulado({ tabelas: AMBAS });
    const resultado = conferirAntesDaProducao({
      url: URL_DE_PRODUCAO,
      ambiente: { ...PIPELINE_DA_MAIN, GITHUB_REF: 'refs/heads/outro' },
      executar: banco.executar,
    });
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toMatch(/^recusado:/);
    expect(banco.entradas).toEqual([]);
  });
});

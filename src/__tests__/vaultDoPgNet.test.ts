import { describe, expect, it } from 'vitest';
import {
  SEGREDO_DA_CHAVE,
  SEGREDO_DA_URL,
  codigoDoErroDoBanco,
  conferirEntrada,
  gravarSegredosDoVault,
  sqlDoVault,
} from '../../scripts/gravar-vault-do-pg-net.mjs';
import type { ExecutorDoImportador } from '../../scripts/importar-app-atual.mjs';

const URL_DE_PRODUCAO =
  'postgresql://postgres.ayilvxvjutisbaukhmyw:senha@aws-0-us-west-2.pooler.supabase.com:5432/postgres';
const CHAVE = 'chave-secreta-de-teste';

function bancoSimulado(falhar = false, erroDoBanco = '') {
  const entradas: Array<{ programa: string; sql: string | undefined }> = [];
  const executar: ExecutorDoImportador = (programa, _argumentos, opcoes) => {
    if (opcoes.input === undefined) return { status: programa === 'psql' ? 0 : 1 };
    entradas.push({ programa, sql: opcoes.input });
    return { status: falhar ? 3 : 0, stdout: '', stderr: falhar ? erroDoBanco : '' };
  };
  return { executar, entradas };
}

describe('D-993 · D1 · o Vault do pg_net é gravado pelo pipeline, nunca por migration', () => {
  it('grava a URL e a chave por COPY, então o valor não aparece na instrução', () => {
    const sql = sqlDoVault({ url: 'https://znbkwjirbxcnujlgzkfa.supabase.co', chave: CHAVE });
    const [instrucoes] = sql.split('FROM STDIN;');
    expect(instrucoes).not.toContain(CHAVE);
    expect(sql).toContain('COPY segredos_do_pipeline (nome, valor, descricao) FROM STDIN;');
    expect(sql).toContain(`vault.create_secret(e.valor, e.nome, e.descricao)`);
    expect(sql).toContain(`vault.update_secret(s.id, e.valor, e.nome, e.descricao)`);
    expect(sql).not.toContain('INSERT INTO vault.secrets');
  });

  it('é idempotente: atualiza o que existe e cria só o que falta, pelo nome', () => {
    const sql = sqlDoVault({ url: 'https://znbkwjirbxcnujlgzkfa.supabase.co', chave: CHAVE });
    expect(sql.indexOf('vault.update_secret')).toBeLessThan(sql.indexOf('vault.create_secret'));
    expect(sql).toContain('WHERE NOT EXISTS (SELECT 1 FROM vault.secrets s WHERE s.name = e.nome)');
    expect(sql).toContain('DROP TABLE segredos_do_pipeline;');
  });

  it('escapa barra invertida, tabulação e quebra de linha do valor', () => {
    const sql = sqlDoVault({ url: 'https://x.supabase.co', chave: 'a\tb\\c\nd' });
    expect(sql).toContain('a\\tb\\\\c\\nd');
  });

  it('aceita só os dois projetos da Central e exige a chave secreta', () => {
    expect(conferirEntrada('vyqhrmmhimrrmdufnzdn', { SUPABASE_SECRET_KEY: CHAVE }).erro).toMatch(/projetos da Central/);
    expect(conferirEntrada('ayilvxvjutisbaukhmyw', {}).erro).toMatch(/SUPABASE_SECRET_KEY/);
    expect(
      conferirEntrada('ayilvxvjutisbaukhmyw', { SUPABASE_SECRET_KEY: CHAVE, SUPABASE_PROJECT_REF: 'znbkwjirbxcnujlgzkfa' })
        .erro,
    ).toMatch(/mesmo projeto/);
    expect(conferirEntrada('ayilvxvjutisbaukhmyw', { SUPABASE_SECRET_KEY: CHAVE })).toMatchObject({
      ok: true,
      url: 'https://ayilvxvjutisbaukhmyw.supabase.co',
    });
  });

  it('grava no projeto da BANCO_URL e devolve só os nomes, nunca os valores', () => {
    const banco = bancoSimulado();
    const resultado = gravarSegredosDoVault({
      url: URL_DE_PRODUCAO,
      ambiente: { SUPABASE_SECRET_KEY: CHAVE },
      executar: banco.executar,
    });
    expect(resultado).toEqual({ ok: true, url: 'https://ayilvxvjutisbaukhmyw.supabase.co', segredos: [SEGREDO_DA_URL, SEGREDO_DA_CHAVE] });
    expect(JSON.stringify(resultado)).not.toContain(CHAVE);
    expect(banco.entradas).toHaveLength(1);
    expect(banco.entradas[0]?.sql).toContain(CHAVE);
  });

  it('recusa o projeto do app antigo e não abre conexão', () => {
    const banco = bancoSimulado();
    const resultado = gravarSegredosDoVault({
      url: 'postgresql://postgres.vyqhrmmhimrrmdufnzdn:senha@aws-0-sa-east-1.pooler.supabase.com:5432/postgres',
      ambiente: { SUPABASE_SECRET_KEY: CHAVE },
      executar: banco.executar,
    });
    expect(resultado.ok).toBe(false);
    expect(banco.entradas).toEqual([]);
  });

  it('quando o banco recusa, o aviso traz só o SQLSTATE, nunca o valor', () => {
    const banco = bancoSimulado(
      true,
      `ERROR:  permissão negada\nCONTEXT: COPY segredos_do_pipeline, line 1: central_chave_secreta\t${CHAVE}\nSQL state: 42501`,
    );
    const resultado = gravarSegredosDoVault({
      url: URL_DE_PRODUCAO,
      ambiente: { SUPABASE_SECRET_KEY: CHAVE },
      executar: banco.executar,
    });
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toContain('SQLSTATE 42501');
    expect(JSON.stringify(resultado)).not.toContain(CHAVE);
    expect(codigoDoErroDoBanco('SQL state: 42P01')).toBe('42P01');
    expect(codigoDoErroDoBanco('sem SQLSTATE')).toBeUndefined();
  });

  it('quando o banco recusa, o erro não carrega o valor do segredo', () => {
    const banco = bancoSimulado(true);
    const resultado = gravarSegredosDoVault({
      url: URL_DE_PRODUCAO,
      ambiente: { SUPABASE_SECRET_KEY: CHAVE },
      executar: banco.executar,
    });
    expect(resultado.ok).toBe(false);
    expect(JSON.stringify(resultado)).not.toContain(CHAVE);
  });
});

import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  MIGRATION_DO_NUCLEO,
  migrationsDoNucleo,
  planejarMigrations,
  resolverDestinoDasMigrations,
  rodarMigrationsDoNucleo,
  sqlDaAplicacao,
} from '../../scripts/aplicar-migrations-nucleo.mjs';
import type { ExecutorDoImportador } from '../../scripts/importar-app-atual.mjs';

const raiz = resolve(__dirname, '../..');
const pastaDasMigrations = join(raiz, 'supabase/migrations');
const URL_LOCAL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const URL_DE_PRODUCAO =
  'postgresql://postgres.ayilvxvjutisbaukhmyw:senha@aws-0-us-west-2.pooler.supabase.com:5432/postgres';
const URL_DE_HOMOLOGACAO =
  'postgresql://postgres.znbkwjirbxcnujlgzkfa:senha@aws-0-sa-east-1.pooler.supabase.com:5432/postgres';
const URL_DO_APP_ANTIGO =
  'postgresql://postgres.vyqhrmmhimrrmdufnzdn:senha@aws-0-sa-east-1.pooler.supabase.com:5432/postgres';
const EXECUCAO = 'https://github.com/jvsurmano123/sal-projeto-v1/actions/runs/123456';
const PIPELINE_DA_MAIN = {
  MIGRATIONS_AMBIENTE: 'producao',
  SUPABASE_PROJECT_REF: 'ayilvxvjutisbaukhmyw',
  GITHUB_ACTIONS: 'true',
  GITHUB_REF: 'refs/heads/main',
  MIGRATIONS_EXECUCAO: EXECUCAO,
};
const HOMOLOGACAO = { MIGRATIONS_AMBIENTE: 'homologacao', SUPABASE_PROJECT_REF: 'znbkwjirbxcnujlgzkfa' };

const migracao = (versao: string, nome = 'central_assunto') => ({ arquivo: `${versao}_${nome}.sql`, versao, nome });

function bancoSimulado(versoesNoBanco: ReadonlyArray<string>, falharEm?: string) {
  const entradas: string[] = [];
  const executar: ExecutorDoImportador = (programa, _argumentos, opcoes) => {
    if (opcoes.input === undefined) return { status: programa === 'psql' ? 0 : 1 };
    entradas.push(opcoes.input);
    if (opcoes.input.includes('to_regclass')) return { status: 0, stdout: versoesNoBanco.length > 0 ? 't' : 'f' };
    if (opcoes.input.includes('string_agg')) return { status: 0, stdout: versoesNoBanco.join(',') };
    if (falharEm !== undefined && opcoes.input.includes(`'${falharEm}'`)) return { status: 3, stdout: '' };
    return { status: 0, stdout: '' };
  };
  return { executar, entradas };
}

const doRepositorio = () => migrationsDoNucleo(readdirSync(pastaDasMigrations));

describe('D-731 · ENG-070 · issue 356 · o pipeline aplica só as migrations do central e do migracao', () => {
  it('separa as migrations do núcleo das do app atual e ordena pela versão', () => {
    expect(
      migrationsDoNucleo([
        '20261201120100_central_cria_retiro_d820.sql',
        '0048_convite_vinculado_a_email.sql',
        '20261127120000_plano_tatico.sql',
        '20261201120000_central_cria_acesso_d715.sql',
        '20261201171900_migracao_cria_de_para_d830.sql',
        'README.md',
      ]),
    ).toEqual([
      migracao('20261201120000', 'central_cria_acesso_d715'),
      migracao('20261201120100', 'central_cria_retiro_d820'),
      migracao('20261201171900', 'migracao_cria_de_para_d830'),
    ]);
  });

  it('toda migration do repositório com _central_ ou _migracao_ no nome segue o padrão que o pipeline reconhece', () => {
    const doNucleoPeloNome = readdirSync(pastaDasMigrations).filter((arquivo) => /_(central|migracao)_/.test(arquivo));
    expect(doNucleoPeloNome.filter((arquivo) => !MIGRATION_DO_NUCLEO.test(arquivo))).toEqual([]);
    expect(doRepositorio().length).toBe(doNucleoPeloNome.length);
  });

  it('pendente é a migration do núcleo cuja versão não está no histórico; as do app atual no histórico não contam', () => {
    const plano = planejarMigrations(
      [migracao('20261201120000'), migracao('20261201120100'), migracao('20261202120000')],
      ['20261118182318', '20261201120000'],
    );
    expect(plano.ok && plano.pendentes.map((m) => m.versao)).toEqual(['20261201120100', '20261202120000']);
  });

  it('só para frente: recusa migration nova com versão anterior à última do núcleo já aplicada', () => {
    const plano = planejarMigrations([migracao('20261201120000'), migracao('20261202120000')], ['20261202120000']);
    expect(plano.ok).toBe(false);
    expect(plano.erro).toContain('20261201120000_central_assunto.sql');
    expect(plano.erro).toContain('ENG-070');
  });

  it('a aplicação grava a versão e o nome no histórico do Supabase na mesma transação da migration', () => {
    const sql = sqlDaAplicacao(migracao('20261201120000', 'central_cria_acesso_d715'), 'CREATE TABLE central.x ();');
    expect(sql.indexOf('CREATE TABLE central.x ();')).toBeLessThan(sql.indexOf('INSERT INTO'));
    expect(sql).toContain(
      "INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES ('20261201120000', 'central_cria_acesso_d715');",
    );
  });
});

describe('D-731 · issue 356 · produção só pelo workflow da main aprovado pelo dono', () => {
  it('banco local roda sem aprovação', () => {
    expect(resolverDestinoDasMigrations(URL_LOCAL).ambiente).toBe('local');
  });

  it('banco remoto sem MIGRATIONS_AMBIENTE é recusado', () => {
    expect(resolverDestinoDasMigrations(URL_DE_PRODUCAO, {}).ok).toBe(false);
  });

  it('produção com o pipeline da main e a execução aprovada', () => {
    const destino = resolverDestinoDasMigrations(URL_DE_PRODUCAO, PIPELINE_DA_MAIN);
    expect(destino).toMatchObject({ ok: true, ambiente: 'producao', execucao: EXECUCAO });
  });

  it.each([
    ['fora do GitHub Actions (à mão)', { GITHUB_ACTIONS: undefined }, /pipeline/],
    ['de outra branch', { GITHUB_REF: 'refs/heads/feat/x' }, /pipeline/],
    ['sem a execução do workflow', { MIGRATIONS_EXECUCAO: undefined }, /MIGRATIONS_EXECUCAO/],
    [
      'com execução de outro repositório',
      { MIGRATIONS_EXECUCAO: 'https://github.com/x/y/actions/runs/1' },
      /MIGRATIONS_EXECUCAO/,
    ],
  ])('produção %s é recusada', (_caso, mudanca, erro) => {
    const destino = resolverDestinoDasMigrations(URL_DE_PRODUCAO, { ...PIPELINE_DA_MAIN, ...mudanca });
    expect(destino.ok).toBe(false);
    expect(destino.erro).toMatch(erro);
  });

  it('MIGRATIONS_AMBIENTE=producao com outro projeto é recusado', () => {
    expect(resolverDestinoDasMigrations(URL_DE_HOMOLOGACAO, PIPELINE_DA_MAIN).erro).toMatch(
      /não é o projeto de produção/,
    );
  });

  it.each([
    ['vyqhrmmhimrrmdufnzdn', URL_DO_APP_ANTIGO],
    ['omnbwnwskhckqgekqidx', 'postgresql://postgres.omnbwnwskhckqgekqidx:senha@aws-0-sa-east-1.pooler.supabase.com:5432/postgres'],
  ])('o projeto do app antigo (%s) é recusado como destino', (_ref, url) => {
    expect(resolverDestinoDasMigrations(url, PIPELINE_DA_MAIN).erro).toMatch(/app antigo/);
    expect(resolverDestinoDasMigrations(url, HOMOLOGACAO).erro).toMatch(/app antigo/);
  });

  it('produção exige SUPABASE_PROJECT_REF no projeto de produção da Central (D-1002)', () => {
    expect(
      resolverDestinoDasMigrations(URL_DE_PRODUCAO, { ...PIPELINE_DA_MAIN, SUPABASE_PROJECT_REF: 'znbkwjirbxcnujlgzkfa' })
        .erro,
    ).toMatch(/SUPABASE_PROJECT_REF/);
  });

  it('homologação exige o projeto de homologação nos dois lados', () => {
    expect(resolverDestinoDasMigrations(URL_DE_HOMOLOGACAO, HOMOLOGACAO).ambiente).toBe('homologacao');
    expect(resolverDestinoDasMigrations(URL_DE_HOMOLOGACAO, { ...HOMOLOGACAO, SUPABASE_PROJECT_REF: '' }).erro).toMatch(
      /SUPABASE_PROJECT_REF/,
    );
    expect(resolverDestinoDasMigrations(URL_DE_PRODUCAO, HOMOLOGACAO).erro).toMatch(/homologação/);
  });
});

describe('D-731 · issue 356 · plano e aplicação', () => {
  it('o plano só lê o banco (transação somente leitura) e lista todas as pendentes', () => {
    const banco = bancoSimulado([]);
    const resultado = rodarMigrationsDoNucleo({ url: URL_LOCAL, raiz, executar: banco.executar });
    expect(resultado).toMatchObject({ ok: true, modo: 'plano', aplicadas: [] });
    expect(resultado.pendentes?.length).toBe(doRepositorio().length);
    expect(banco.entradas.every((sql) => sql.startsWith('SET TRANSACTION READ ONLY;'))).toBe(true);
  });

  it('aplicar roda uma transação por migration pendente, na ordem, com o conteúdo do arquivo', () => {
    const [primeira, ...resto] = doRepositorio();
    const banco = bancoSimulado([primeira?.versao ?? '']);
    const resultado = rodarMigrationsDoNucleo({ url: URL_LOCAL, raiz, modo: 'aplicar', executar: banco.executar });
    expect(resultado.ok).toBe(true);
    expect(resultado.aplicadas?.map((m) => m.arquivo)).toEqual(resto.map((m) => m.arquivo));
    const gravacoes = banco.entradas.filter((sql) => sql.includes('INSERT INTO supabase_migrations'));
    expect(gravacoes).toHaveLength(resto.length);
    const segunda = resto[0];
    if (segunda === undefined) return;
    expect(gravacoes[0]).toContain(readFileSync(join(pastaDasMigrations, segunda.arquivo), 'utf8'));
  });

  it('a primeira que falha para tudo e diz quais já ficaram aplicadas', () => {
    const [primeira, segunda, terceira] = doRepositorio();
    if (primeira === undefined || segunda === undefined || terceira === undefined) throw new Error('poucas migrations');
    const banco = bancoSimulado([primeira.versao], terceira.versao);
    const resultado = rodarMigrationsDoNucleo({ url: URL_LOCAL, raiz, modo: 'aplicar', executar: banco.executar });
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toContain(`${terceira.arquivo} falhou e foi desfeita inteira`);
    expect(resultado.aplicadas?.map((m) => m.arquivo)).toEqual([segunda.arquivo]);
  });

  it('nada roda contra banco recusado nem com modo desconhecido', () => {
    const banco = bancoSimulado([]);
    expect(rodarMigrationsDoNucleo({ url: URL_DE_PRODUCAO, raiz, modo: 'aplicar', executar: banco.executar }).ok).toBe(
      false,
    );
    expect(rodarMigrationsDoNucleo({ url: URL_LOCAL, raiz, modo: 'forcar', executar: banco.executar }).erro).toMatch(
      /modo "forcar"/,
    );
    expect(banco.entradas).toEqual([]);
  });
});

describe('D-998 · migration fora da lista de permitidos só com a aprovação do dono', () => {
  it('no projeto do pipeline, aplicar sem aprovação é recusado e nada é gravado', () => {
    const banco = bancoSimulado([]);
    const resultado = rodarMigrationsDoNucleo({
      url: URL_DE_PRODUCAO,
      ambiente: PIPELINE_DA_MAIN,
      modo: 'aplicar',
      raiz,
      executar: banco.executar,
    });
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toMatch(/fora da lista de permitidos/);
    expect(resultado.erro).toMatch(/producao-destrutiva/);
    expect(banco.entradas.some((sql) => sql.includes('INSERT INTO supabase_migrations'))).toBe(false);
  });

  it('a homologação tem a mesma trava do que a produção', () => {
    const banco = bancoSimulado([]);
    const resultado = rodarMigrationsDoNucleo({
      url: URL_DE_HOMOLOGACAO,
      ambiente: HOMOLOGACAO,
      modo: 'aplicar',
      raiz,
      executar: banco.executar,
    });
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toMatch(/fora da lista de permitidos/);
  });

  it('com a aprovação do environment producao-destrutiva, aplica todas na ordem', () => {
    const banco = bancoSimulado([]);
    const resultado = rodarMigrationsDoNucleo({
      url: URL_DE_PRODUCAO,
      ambiente: { ...PIPELINE_DA_MAIN, MIGRATIONS_DESTRUTIVAS_APROVADAS: 'true' },
      modo: 'aplicar',
      raiz,
      executar: banco.executar,
    });
    expect(resultado.ok).toBe(true);
    expect(resultado.aplicadas?.length).toBe(doRepositorio().length);
  });

  it('no banco local a trava não atrapalha o desenvolvimento', () => {
    const banco = bancoSimulado([]);
    expect(rodarMigrationsDoNucleo({ url: URL_LOCAL, raiz, modo: 'aplicar', executar: banco.executar }).ok).toBe(true);
  });
});

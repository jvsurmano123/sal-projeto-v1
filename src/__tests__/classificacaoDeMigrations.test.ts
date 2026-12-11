import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  classificarComando,
  comandosDoSql,
  comandosForaDosPermitidos,
} from '../../scripts/classificar-comandos.mjs';

const raiz = resolve(__dirname, '../..');
const pastaDasMigrations = join(raiz, 'supabase/migrations');

const APROVADAS_FORA_DA_LISTA = new Set([
  '20261209185900_central_liga_pg_cron_e_pg_net.sql',
  '20261209190100_central_agenda_o_motor_de_derivados_d993.sql',
  '20261209420000_central_pluviometro_nome_por_retiro_ativo_d829.sql',
  '20261211151847_central_padrao_saude_v2_d941.sql',
  '20261211204600_central_implantacao_completa_e9.sql',
]);

const permitido = (sql: string) => comandosForaDosPermitidos(sql);
const motivo = (sql: string) => comandosForaDosPermitidos(sql)[0]?.motivo ?? '';
const rotulo = (sql: string) => comandosForaDosPermitidos(sql)[0]?.rotulo ?? '';

describe('D-998 · separação dos comandos do SQL', () => {
  it('o ponto e vírgula dentro do corpo da função em dollar quote não separa comando', () => {
    const sql = `CREATE FUNCTION central.f() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1;
  PERFORM 2;
END
$$;
CREATE TABLE central.x (id uuid);`;
    expect(comandosDoSql(sql)).toHaveLength(2);
    expect(comandosDoSql(sql)[0]).toMatch(/^CREATE FUNCTION/);
  });

  it('o ponto e vírgula dentro de string e o comentário não contam', () => {
    const sql = `INSERT INTO central.x (nome) VALUES ('a;b');
-- DROP TABLE central.x;
CREATE INDEX x_nome ON central.x (nome);`;
    expect(comandosDoSql(sql)).toHaveLength(2);
    expect(permitido(sql)).toEqual([]);
  });
});

describe('D-998 · lista de comandos permitidos', () => {
  it.each([
    ['CREATE TABLE', 'CREATE TABLE central.x (id uuid);'],
    ['CREATE TABLE IF NOT EXISTS', 'CREATE TABLE IF NOT EXISTS central.x (id uuid);'],
    ['CREATE INDEX', 'CREATE INDEX x_nome ON central.x (nome);'],
    ['CREATE UNIQUE INDEX', 'CREATE UNIQUE INDEX x_nome_uq ON central.x (nome);'],
    ['CREATE VIEW', 'CREATE VIEW central.v AS SELECT 1 AS um;'],
    ['CREATE OR REPLACE VIEW', 'CREATE OR REPLACE VIEW central.v AS SELECT 1 AS um;'],
    ['CREATE FUNCTION', 'CREATE FUNCTION central.f() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;'],
    ['CREATE OR REPLACE FUNCTION', 'CREATE OR REPLACE FUNCTION central.f() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;'],
    ['CREATE POLICY', 'CREATE POLICY p ON central.x FOR SELECT TO authenticated USING (true);'],
    ['CREATE TRIGGER', 'CREATE TRIGGER t AFTER INSERT ON central.x FOR EACH ROW EXECUTE FUNCTION central.f();'],
    ['CREATE SCHEMA', 'CREATE SCHEMA central;'],
    ['CREATE TYPE', "CREATE TYPE central.estado AS ENUM ('a', 'b');"],
    ['ADD COLUMN anulável', 'ALTER TABLE central.x ADD COLUMN nome text;'],
    ['ADD COLUMN com padrão', 'ALTER TABLE central.x ADD COLUMN ativo boolean NOT NULL DEFAULT true;'],
    ['ADD COLUMN IF NOT EXISTS', 'ALTER TABLE central.x ADD COLUMN IF NOT EXISTS nome text;'],
    ['ADD CONSTRAINT', 'ALTER TABLE central.x ADD CONSTRAINT x_fk FOREIGN KEY (y) REFERENCES central.y (id);'],
    ['ENABLE ROW LEVEL SECURITY', 'ALTER TABLE central.x ENABLE ROW LEVEL SECURITY;'],
    ['FORCE ROW LEVEL SECURITY', 'ALTER TABLE central.x FORCE ROW LEVEL SECURITY;'],
    ['SET DEFAULT', 'ALTER TABLE central.x ALTER COLUMN nome SET DEFAULT 0;'],
    ['GRANT', 'GRANT SELECT ON central.x TO authenticated;'],
    ['REVOKE', 'REVOKE ALL ON central.x FROM anon;'],
    ['INSERT de semente', "INSERT INTO central.x (nome) VALUES ('semente');"],
    ['SELECT de relógio', 'SELECT cron.schedule(\'job\', \'0 * * * *\', \'SELECT 1\');'],
    ['INSERT idempotente', "INSERT INTO central.x (nome) VALUES ('semente') ON CONFLICT (nome) DO NOTHING;"],
    ['COMMENT ON', 'COMMENT ON TABLE central.x IS \'assunto\';'],
    ['NOTIFY do PostgREST', "NOTIFY pgrst, 'reload schema';"],
  ])('%s passa', (_caso, sql) => {
    expect(permitido(sql)).toEqual([]);
  });
});

describe('D-998 · comandos que desviam para a aprovação do dono', () => {
  it.each([
    ['DROP TABLE', 'DROP TABLE central.x;', /DROP/],
    ['DROP COLUMN', 'ALTER TABLE central.x DROP COLUMN nome;', /DROP COLUMN/],
    ['DROP CONSTRAINT', 'ALTER TABLE central.x DROP CONSTRAINT x_fk;', /DROP CONSTRAINT/],
    ['UPDATE', 'UPDATE central.x SET nome = \'outro\';', /UPDATE/],
    ['DELETE', 'DELETE FROM central.x WHERE id = 1;', /DELETE/],
    ['TRUNCATE', 'TRUNCATE central.x;', /TRUNCATE/],
    ['ALTER COLUMN TYPE', 'ALTER TABLE central.x ALTER COLUMN nome TYPE integer;', /ALTER COLUMN TYPE/],
    ['SET NOT NULL', 'ALTER TABLE central.x ALTER COLUMN nome SET NOT NULL;', /SET NOT NULL/],
    ['bloco DO', 'DO $$ BEGIN PERFORM 1; END $$;', /DO/],
    ['RENAME', 'ALTER TABLE central.x RENAME TO y;', /RENAME/],
    ['DISABLE ROW LEVEL SECURITY', 'ALTER TABLE central.x DISABLE ROW LEVEL SECURITY;', /DISABLE ROW LEVEL SECURITY/],
    ['ADD COLUMN NOT NULL sem DEFAULT', 'ALTER TABLE central.x ADD COLUMN nome text NOT NULL;', /NOT NULL sem DEFAULT/],
    ['CREATE EXTENSION', 'CREATE EXTENSION IF NOT EXISTS pg_net;', /fora da lista/],
    ['comando desconhecido', 'VACUUM central.x;', /fora da lista/],
    ['SELECT solto', 'SELECT set_config(\'search_path\', \'\', false);', /fora da lista/],
    ['upsert', "INSERT INTO central.x (id) VALUES ('a') ON CONFLICT (id) DO UPDATE SET nome = 'b';", /DO UPDATE/],
  ])('%s desvia', (_caso, sql, esperado) => {
    expect(motivo(sql)).toMatch(esperado);
  });
});

describe('D-998 · os furos que a revisão do PR #478 mostrou', () => {
  it('função com DELETE no corpo não serve de esconderijo para o SELECT que a chama', () => {
    const sql = `CREATE OR REPLACE FUNCTION central.f() RETURNS void LANGUAGE sql AS $$ DELETE FROM central.x $$;
SELECT central.f();`;
    expect(permitido(sql)).toHaveLength(1);
    expect(rotulo(sql)).toMatch(/^SELECT/);
  });

  it('INSERT com ON CONFLICT ... DO UPDATE desvia, porque altera a linha que já existe', () => {
    expect(motivo("INSERT INTO central.x (id) VALUES ('a') ON CONFLICT (id) DO UPDATE SET nome = 'b';")).toMatch(
      /DO UPDATE/,
    );
    expect(permitido("INSERT INTO central.x (id) VALUES ('a') ON CONFLICT (id) DO NOTHING;")).toEqual([]);
  });

  it('o escape de barra invertida na string E não esconde o comando seguinte', () => {
    const sql = "SELECT E'a\\'b';\nDROP TABLE central.x;";
    const problemas = comandosForaDosPermitidos(sql);
    expect(problemas.map((problema) => problema.motivo)).toContain('DROP remove o que já existe');
  });
});

describe('D-998 · troca no mesmo arquivo (D-998, B5)', () => {
  it('DROP POLICY e CREATE POLICY com o mesmo nome e na mesma tabela contam como troca', () => {
    const sql = `DROP POLICY le_quem ON central.pedido;
CREATE POLICY le_quem ON central.pedido FOR SELECT TO authenticated USING (true);`;
    expect(permitido(sql)).toEqual([]);
  });

  it('DROP TRIGGER e CREATE TRIGGER com o mesmo nome e na mesma tabela contam como troca', () => {
    const sql = `DROP TRIGGER audita ON central.x;
CREATE TRIGGER audita AFTER INSERT ON central.x FOR EACH ROW EXECUTE FUNCTION central.auditar();`;
    expect(permitido(sql)).toEqual([]);
  });

  it('cron.unschedule e cron.schedule com o mesmo nome contam como troca', () => {
    const sql = `SELECT cron.unschedule('central_job');
SELECT cron.schedule('central_job', '0 * * * *', 'SELECT central.f()');`;
    expect(permitido(sql)).toEqual([]);
  });

  it('DROP POLICY sem a recriação desvia', () => {
    expect(motivo('DROP POLICY le_quem ON central.pedido;')).toMatch(/sem a recriação/);
  });

  it('DROP POLICY com a recriação em outra tabela desvia', () => {
    const sql = `DROP POLICY le_quem ON central.pedido;
CREATE POLICY le_quem ON central.outro FOR SELECT USING (true);`;
    expect(permitido(sql)[0]?.motivo).toMatch(/sem a recriação/);
  });

  it('cron.unschedule sem o schedule desvia', () => {
    expect(motivo("SELECT cron.unschedule('central_job');")).toMatch(/sem a recriação/);
  });

  it('a troca também vale quando outro comando do arquivo desvia', () => {
    const sql = `DROP POLICY le_quem ON central.pedido;
CREATE POLICY le_quem ON central.pedido FOR SELECT USING (true);
UPDATE central.pedido SET estado = 'a';`;
    expect(permitido(sql)).toHaveLength(1);
    expect(rotulo(sql)).toMatch(/^UPDATE/);
  });
});

describe('D-998 · as migrations de hoje', () => {
  const arquivos = readdirSync(pastaDasMigrations).filter((arquivo) => /_(central|migracao)_/.test(arquivo));

  it('o que já está na main passa, menos o que muda dado ou estado existente', () => {
    const fora = arquivos.filter(
      (arquivo) => comandosForaDosPermitidos(readFileSync(join(pastaDasMigrations, arquivo), 'utf8')).length > 0,
    );
    expect(fora).toContain('20261201161200_central_pan_item_consumo_inteiro_e_liga_suplemento_d081_d301.sql');
    expect(fora).toContain(
      '20261203200000_central_rebanho_raca_causa_de_morte_idade_da_categoria_e_fila_de_aprovacao_d055_d070_d334_d906.sql',
    );
    expect(fora).not.toContain('20261201120000_central_cria_acesso_cliente_e_fazenda_d715.sql');
    expect(fora).not.toContain('20261208121000_central_aplica_excecao_de_aprovar_na_fila_d716.sql');
  });

  it('todo arquivo que desvia tem um comando que muda ou remove o que já existe', () => {
    const fora = arquivos.filter(
      (arquivo) => comandosForaDosPermitidos(readFileSync(join(pastaDasMigrations, arquivo), 'utf8')).length > 0,
    );
    const risco = /\bupdate\b|\bdo\s*\$|\bdrop\b|\bdisable trigger\b|\bdrop not null\b/i;
    expect(
      fora.filter(
        (arquivo) =>
          !APROVADAS_FORA_DA_LISTA.has(arquivo) &&
          !risco.test(readFileSync(join(pastaDasMigrations, arquivo), 'utf8')),
      ),
    ).toEqual([]);
  });

  it('nenhuma migration da lista de permitidos é classificada como fora (sem falso positivo novo)', () => {
    const foraSemRisco = arquivos.filter((arquivo) => {
      const conteudo = readFileSync(join(pastaDasMigrations, arquivo), 'utf8');
      const risco = /\bupdate\b|\bdo\s*\$|\bdrop\b|\bdisable trigger\b|\bdrop not null\b/i;
      return !APROVADAS_FORA_DA_LISTA.has(arquivo) && !risco.test(conteudo) && comandosForaDosPermitidos(conteudo).length > 0;
    });
    expect(foraSemRisco).toEqual([]);
  });
});

describe('D-998 · o classificador é um só para os dois ambientes', () => {
  it('classifica comando a comando, sem depender do ambiente', () => {
    expect(classificarComando('CREATE TABLE central.x (id uuid)')).toEqual({ tipo: 'permitido' });
    expect(classificarComando('UPDATE central.x SET a = 1')).toMatchObject({ tipo: 'proibido' });
    expect(classificarComando('DROP POLICY p ON central.x')).toMatchObject({ tipo: 'remocao', nome: 'p' });
    expect(classificarComando('CREATE POLICY p ON central.x FOR SELECT USING (true)')).toMatchObject({
      tipo: 'criacao',
      nome: 'p',
    });
  });
});

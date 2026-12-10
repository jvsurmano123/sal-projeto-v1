import { describe, expect, it } from 'vitest';
import { conferirOrdemDasMigrations, migracoesVersionadas, versaoDaMigration } from '../../scripts/conferir-ordem-das-migrations.mjs';

const NA_MAIN = [
  '20261204050000_central_projecao_dieta_e_confinamento_do_cliente.sql',
  '20261204060000_central_adiciona_geometria_do_pasto_t283.sql',
  '0048_convite_vinculado_a_email.sql',
  'README.md',
];

describe('D-998 · ENG-070 · migration nova precisa de versão posterior à última da main', () => {
  it('lê a versão só de migration versionada', () => {
    expect(versaoDaMigration('20261204060000_central_adiciona_geometria_do_pasto_t283.sql')).toBe('20261204060000');
    expect(versaoDaMigration('README.md')).toBeUndefined();
    expect(migracoesVersionadas(NA_MAIN).map((migration) => migration.versao)).toEqual([
      '0048',
      '20261204050000',
      '20261204060000',
    ]);
  });

  it('aceita a migration com versão posterior à última da main', () => {
    const resultado = conferirOrdemDasMigrations(NA_MAIN, [
      ...NA_MAIN,
      '20261208120000_central_cria_algo_d998.sql',
    ]);
    expect(resultado.ok).toBe(true);
    expect(resultado.novas.map((migration) => migration.arquivo)).toEqual(['20261208120000_central_cria_algo_d998.sql']);
  });

  it('recusa versão anterior e a mensagem diz qual arquivo renomear', () => {
    const resultado = conferirOrdemDasMigrations(NA_MAIN, [
      ...NA_MAIN,
      '20261203090000_central_cria_algo_antigo.sql',
    ]);
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toContain('20261203090000_central_cria_algo_antigo.sql');
    expect(resultado.erro).toContain('20261204060000_central_adiciona_geometria_do_pasto_t283.sql');
    expect(resultado.erro).toContain('ENG-070');
  });

  it('recusa a repetição da última versão da main', () => {
    const resultado = conferirOrdemDasMigrations(NA_MAIN, [
      ...NA_MAIN,
      '20261204060000_central_outro_assunto.sql',
    ]);
    expect(resultado.ok).toBe(false);
  });

  it('não olha migration já presente na main', () => {
    const resultado = conferirOrdemDasMigrations(NA_MAIN, NA_MAIN);
    expect(resultado.ok).toBe(true);
    expect(resultado.novas).toEqual([]);
  });
});

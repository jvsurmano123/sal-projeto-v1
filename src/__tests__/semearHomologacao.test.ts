import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  HOMOLOGACAO_REF,
  PESSOAS,
  REFS_RECUSADOS,
  SEMENTE,
  montarSemente,
  validarApiDaSemente,
  validarChaveSecreta,
  validarDestino,
  validarSenha,
} from '../../scripts/semear-homologacao.mjs';

const raiz = resolve(__dirname, '../..');
const sql = readFileSync(resolve(raiz, SEMENTE), 'utf8');

function jwtComPapel(papel: string): string {
  const carga = Buffer.from(JSON.stringify({ role: papel }), 'utf8').toString('base64url');
  return ['eyJhbGciOiJIUzI1NiJ9', carga, 'assinatura'].join('.');
}

describe('D-997 · A3 · a semente da homologação só escreve no banco local ou na homologação', () => {
  it('aceita o Supabase local e a homologação', () => {
    expect(validarDestino('postgresql://postgres:postgres@127.0.0.1:54322/postgres').destino).toBe('local');
    expect(validarDestino(`postgresql://postgres.${HOMOLOGACAO_REF}:segredo@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`)).toEqual({
      ok: true,
      destino: HOMOLOGACAO_REF,
    });
    expect(validarDestino(`postgresql://postgres:segredo@db.${HOMOLOGACAO_REF}.supabase.co:5432/postgres`)).toEqual({
      ok: true,
      destino: HOMOLOGACAO_REF,
    });
    expect(validarDestino('postgresql://postgres.outroprojeto:segredo@aws-0-sa-east-1.pooler.supabase.com:5432/postgres').ok).toBe(
      false,
    );
  });

  it.each(REFS_RECUSADOS)('recusa a produção e o app antigo (%s)', (ref) => {
    const resultado = validarDestino(`postgresql://postgres:segredo@db.${ref}.supabase.co:5432/postgres`);
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toContain(ref);
  });

  it('recusa qualquer outro projeto, para não semear o banco errado', () => {
    const resultado = validarDestino('postgresql://postgres:segredo@db.outroprojeto.supabase.co:5432/postgres');
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toContain('outroprojeto');
  });

  it('recusa endereço que troca o servidor por parâmetro ou não é do Supabase', () => {
    expect(validarDestino('postgresql://postgres:segredo@exemplo.com:5432/postgres').ok).toBe(false);
    expect(validarDestino('mysql://postgres:segredo@localhost:3306/postgres').ok).toBe(false);
    expect(validarDestino('não é url').ok).toBe(false);
  });

  it('recusa nome de banco com = ou espaço', () => {
    expect(validarDestino('postgresql://postgres:segredo@127.0.0.1:54322/banco=errado').ok).toBe(false);
    expect(validarDestino('postgresql://postgres:segredo@127.0.0.1:54322/banco%20errado').ok).toBe(false);
    expect(validarDestino('postgresql://postgres:segredo@127.0.0.1:54322/postgres').ok).toBe(true);
  });

  it('recusa o nome de banco que o libpq leria como URI', () => {
    const resultado = validarDestino(
      'postgresql://postgres:segredo@127.0.0.1:54322/postgresql%3A%2F%2Foutro-host%2Fpostgres',
    );
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toMatch(/letras, números e _/);
  });

  it('a API_URL acompanha o destino: Auth local com banco local, o projeto com a homologação', () => {
    expect(validarApiDaSemente('http://127.0.0.1:54321', 'local').ok).toBe(true);
    expect(validarApiDaSemente('https://example.supabase.co', 'local').ok).toBe(false);
    expect(validarApiDaSemente(`https://${HOMOLOGACAO_REF}.supabase.co`, HOMOLOGACAO_REF).ok).toBe(true);
    expect(validarApiDaSemente('https://outroprojeto.supabase.co', HOMOLOGACAO_REF).ok).toBe(false);
  });
});

describe('ENG-170 · D-997 · a semente não aceita chave pública nem senha curta', () => {
  it('recusa chave vazia e chave anon', () => {
    expect(validarChaveSecreta('').ok).toBe(false);
    expect(validarChaveSecreta(jwtComPapel('anon')).ok).toBe(false);
    expect(validarChaveSecreta(jwtComPapel('service_role')).ok).toBe(true);
    expect(validarChaveSecreta('sb_secret_abc').ok).toBe(true);
  });

  it('exige uma senha de pelo menos 12 caracteres, sem exibir o valor', () => {
    expect(validarSenha(undefined).ok).toBe(false);
    expect(validarSenha('curta').ok).toBe(false);
    expect(validarSenha('curta').erro).not.toContain('curta');
    expect(validarSenha('senha-de-teste-1234').ok).toBe(true);
  });
});

describe('D-997 · A3 · a semente monta as contas e o SQL de dados', () => {
  it('as contas têm e-mail de teste e id fixo vindo do Auth', () => {
    const montado = montarSemente(
      [
        { email: 'diretoria@maxima.test', id: '11111111-1111-4111-8111-111111111111' },
        { email: 'dono@serradourada.test', id: '22222222-2222-4222-8222-222222222222' },
      ],
      sql,
    );
    expect(montado).toContain('CREATE TEMP TABLE semente_conta');
    expect(montado).toContain("('diretoria@maxima.test', '11111111-1111-4111-8111-111111111111'::uuid)");
    expect(montado).toContain("('dono@serradourada.test', '22222222-2222-4222-8222-222222222222'::uuid)");
    expect(montado.endsWith(sql)).toBe(true);
  });

  it('só há e-mail fictício no domínio .test', () => {
    expect(PESSOAS.length).toBeGreaterThan(10);
    expect(PESSOAS.filter(([email]) => !email.endsWith('.test'))).toEqual([]);
  });

  it('o SQL da semente não apaga nem atualiza dado existente', () => {
    expect(sql).not.toMatch(/\bTRUNCATE\b/i);
    expect(sql).not.toMatch(/\bDELETE\b/i);
    expect(sql).not.toMatch(/\bUPDATE\b/i);
  });

  it('o comando do banco existe e aponta para o script', () => {
    const pkg = JSON.parse(readFileSync(resolve(raiz, 'package.json'), 'utf8'));
    expect(pkg.scripts['banco:semear-homologacao']).toBe('node scripts/semear-homologacao.mjs');
  });
});

function insertDaSemente(tabela: string): string {
  const bloco = sql.match(new RegExp(`INSERT INTO central\\.${tabela}\\b[\\s\\S]*?;`, 'i'))?.[0];
  expect(bloco, `falta INSERT em central.${tabela}`).toBeDefined();
  return bloco ?? '';
}

describe('SAA-72 · semente mínima de fórmula publicada e vínculo lote-cocho', () => {
  it('cria fórmula, versão vigente e ingredientes do estoque somando 1,0', () => {
    const formula = insertDaSemente('formula');
    const versao = insertDaSemente('formula_versao');
    const ingredientes = insertDaSemente('formula_ingrediente');
    expect(formula).toMatch(/pg_temp\.hid\(21,/);
    expect(formula).toMatch(/pg_temp\.hid\(12, 2\)/);
    expect(versao).toMatch(/pg_temp\.hid\(22,/);
    expect(versao).toMatch(/current_date - 30/);
    expect(versao).toContain("'manual'");
    expect(ingredientes).toMatch(/pg_temp\.hid\(23,/);
    expect(ingredientes).toMatch(/pg_temp\.hid\(14,/);
    const inclusoes = [...ingredientes.matchAll(/0\.\d{6}/g)].map(([valor]) => Number(valor));
    expect(inclusoes).toHaveLength(2);
    expect(inclusoes.reduce((soma, valor) => soma + valor, 0)).toBe(1);
    for (const bloco of [formula, versao, ingredientes]) expect(bloco).toMatch(/ON CONFLICT DO NOTHING;$/);
  });

  it('liga L-0001 ao C-01 ativo com o suplemento da semente e é idempotente', () => {
    const vinculo = insertDaSemente('lote_cocho');
    expect(vinculo).toMatch(/pg_temp\.hid\(24,/);
    expect(vinculo).toContain("'L-0001'");
    expect(vinculo).toContain("'C-01'");
    expect(vinculo).toMatch(/\btrue\b/);
    expect(vinculo).toMatch(/central\.cocho/);
    expect(vinculo).toMatch(/central\.lote/);
    expect(vinculo).toMatch(/pg_temp\.hid\(12, 2\)/);
    expect(vinculo).toMatch(/ON CONFLICT DO NOTHING;$/);
  });
});

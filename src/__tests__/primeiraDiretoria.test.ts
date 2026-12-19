import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  criarPrimeiraDiretoria,
  lerPedidoDoEvento,
  linhasDeMascara,
  sqlDaGravacao,
  validarPedido,
  type Buscar,
} from '../../scripts/criar-primeira-diretoria.mjs';
import type { ExecutorDoImportador } from '../../scripts/importar-app-atual.mjs';

const SENHA_DO_BANCO = 'senha-do-banco-de-producao';
const CHAVE = 'sb_secret_chave-que-nunca-aparece';
const ID_DA_CONTA = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const URL_DE_PRODUCAO = `postgresql://postgres.ayilvxvjutisbaukhmyw:${SENHA_DO_BANCO}@aws-0-us-west-2.pooler.supabase.com:5432/postgres`;
const URL_DE_HOMOLOGACAO = `postgresql://postgres.znbkwjirbxcnujlgzkfa:${SENHA_DO_BANCO}@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`;
const URL_DO_APP_ANTIGO = `postgresql://postgres.vyqhrmmhimrrmdufnzdn:${SENHA_DO_BANCO}@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`;
const PIPELINE_DA_MAIN = {
  MIGRATIONS_AMBIENTE: 'producao',
  SUPABASE_PROJECT_REF: 'ayilvxvjutisbaukhmyw',
  GITHUB_ACTIONS: 'true',
  GITHUB_REF: 'refs/heads/main',
  MIGRATIONS_EXECUCAO: 'https://github.com/jvsurmano123/sal-projeto-v1/actions/runs/987',
};
const PEDIDO = { email: 'Dono@Maxima.com.br', nome: 'Dono da Máxima' };

function bancoSimulado({ diretorias = 0, contas = 0, falharGravacao = false } = {}) {
  const entradas: string[] = [];
  const executar: ExecutorDoImportador = (programa, _argumentos, opcoes) => {
    if (opcoes.input === undefined) return { status: programa === 'psql' ? 0 : 1 };
    entradas.push(opcoes.input);
    if (opcoes.input.includes('READ ONLY')) return { status: 0, stdout: `${diretorias},${contas}` };
    return { status: falharGravacao ? 3 : 0, stdout: '' };
  };
  return { executar, entradas };
}

type Chamada = { url: string; metodo: string; corpo: string | undefined };

function authSimulado({ criar = 200, recuperar = 200, codigo = '' } = {}) {
  const chamadas: Chamada[] = [];
  const buscar: Buscar = async (url, init) => {
    chamadas.push({ url, metodo: init.method ?? 'GET', corpo: typeof init.body === 'string' ? init.body : undefined });
    if (url.endsWith('/auth/v1/admin/users')) {
      const corpo = criar === 200 ? { id: ID_DA_CONTA } : { error_code: codigo };
      return { ok: criar === 200, status: criar, text: async () => JSON.stringify(corpo) };
    }
    if (url.endsWith('/auth/v1/recover')) {
      return { ok: recuperar === 200, status: recuperar, text: async () => '{}' };
    }
    return { ok: true, status: 200, text: async () => '{}' };
  };
  return { buscar, chamadas };
}

const rodar = (
  mudancas: Partial<Parameters<typeof criarPrimeiraDiretoria>[0]> = {},
  banco = bancoSimulado(),
  auth = authSimulado(),
) =>
  criarPrimeiraDiretoria({
    url: URL_DE_PRODUCAO,
    ambiente: PIPELINE_DA_MAIN,
    chave: CHAVE,
    executar: banco.executar,
    buscar: auth.buscar,
    ...PEDIDO,
    ...mudancas,
  });

describe('primeira diretoria · uso único', () => {
  it('cria a conta no Auth, grava a pessoa e a diretoria como o aceite do convite da equipe e pede o e-mail', async () => {
    const banco = bancoSimulado();
    const auth = authSimulado();
    expect(await rodar({}, banco, auth)).toEqual({ ok: true, emailEnviado: true });
    expect(auth.chamadas.map((c) => `${c.metodo} ${c.url}`)).toEqual([
      'POST https://ayilvxvjutisbaukhmyw.supabase.co/auth/v1/admin/users',
      'POST https://ayilvxvjutisbaukhmyw.supabase.co/auth/v1/recover',
    ]);
    expect(JSON.parse(auth.chamadas[0]?.corpo ?? '{}')).toEqual({ email: 'dono@maxima.com.br', email_confirm: true });
    const gravacao = banco.entradas[1] ?? '';
    expect(gravacao).toContain("'maxima', true");
    expect(gravacao).toContain(`'${ID_DA_CONTA}', 'diretoria', NULL`);
    expect(gravacao).toContain("set_config('central.via', 'api', true)");
  });

  it('recusa quando já existe diretoria ativa, sem tocar no Auth', async () => {
    const auth = authSimulado();
    const feito = await rodar({}, bancoSimulado({ diretorias: 1 }), auth);
    expect(feito).toMatchObject({ ok: false, erro: expect.stringMatching(/já existe diretoria ativa/) });
    expect(auth.chamadas).toEqual([]);
  });

  it('a gravação confere de novo, sob trava, que não há diretoria ativa', () => {
    const sql = sqlDaGravacao({ usuarioId: ID_DA_CONTA, nome: 'X', email: 'x@y.com' });
    expect(sql.indexOf('pg_advisory_xact_lock')).toBeLessThan(sql.indexOf('já existe diretoria ativa'));
    expect(sql.indexOf('já existe diretoria ativa')).toBeLessThan(sql.indexOf('INSERT INTO central.usuario'));
  });

  it('recusa e-mail que já é de uma pessoa da Central', async () => {
    const auth = authSimulado();
    expect((await rodar({}, bancoSimulado({ contas: 1 }), auth)).ok).toBe(false);
    expect(auth.chamadas).toEqual([]);
  });

  it('recusa e-mail que já tem conta no Auth, sem gravar na Central', async () => {
    const banco = bancoSimulado();
    const feito = await rodar({}, banco, authSimulado({ criar: 422, codigo: 'email_exists' }));
    expect(feito).toMatchObject({ ok: false, erro: expect.stringMatching(/já tem conta no Auth/) });
    expect(banco.entradas).toHaveLength(1);
  });

  it('se a gravação falha, desfaz a conta do Auth e não pede e-mail', async () => {
    const auth = authSimulado();
    const feito = await rodar({}, bancoSimulado({ falharGravacao: true }), auth);
    expect(feito).toMatchObject({ ok: false, erro: expect.stringMatching(/conta do Auth foi desfeita/) });
    expect(auth.chamadas.map((c) => c.metodo)).toEqual(['POST', 'DELETE']);
  });

  it('se o e-mail não sai, a diretoria fica criada e o resultado diz que o e-mail faltou', async () => {
    expect(await rodar({}, bancoSimulado(), authSimulado({ recuperar: 500 }))).toEqual({ ok: true, emailEnviado: false });
  });

  it.each([
    ['e-mail inválido', { email: 'nao-e-email' }],
    ['e-mail com aspas', { email: "a'b@c.com" }],
    ['nome vazio', { nome: '   ' }],
    ['nome com quebra de linha', { nome: 'a\nb' }],
  ])('recusa %s antes de ler o banco', async (_caso, mudanca) => {
    const banco = bancoSimulado();
    expect((await rodar(mudanca, banco)).ok).toBe(false);
    expect(banco.entradas).toEqual([]);
  });

  it('o nome com apóstrofo vira literal SQL escapado', () => {
    expect(validarPedido({ email: 'a@b.com', nome: "D'Ávila" })).toMatchObject({ ok: true });
    expect(sqlDaGravacao({ usuarioId: ID_DA_CONTA, nome: "D'Ávila", email: 'a@b.com' })).toContain("'D''Ávila'");
  });
});

describe('primeira diretoria · só na produção, só pelo workflow da main', () => {
  it.each([
    ['banco local', { url: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres', ambiente: {} }],
    ['homologação', { url: URL_DE_HOMOLOGACAO, ambiente: { ...PIPELINE_DA_MAIN, SUPABASE_PROJECT_REF: 'znbkwjirbxcnujlgzkfa' } }],
    ['homologação declarada', { url: URL_DE_HOMOLOGACAO, ambiente: { MIGRATIONS_AMBIENTE: 'homologacao', SUPABASE_PROJECT_REF: 'znbkwjirbxcnujlgzkfa' } }],
    ['app antigo', { url: URL_DO_APP_ANTIGO, ambiente: PIPELINE_DA_MAIN }],
    ['fora do Actions', { ambiente: { ...PIPELINE_DA_MAIN, GITHUB_ACTIONS: undefined } }],
    ['de outra branch', { ambiente: { ...PIPELINE_DA_MAIN, GITHUB_REF: 'refs/heads/feat/x' } }],
    ['sem a execução do workflow', { ambiente: { ...PIPELINE_DA_MAIN, MIGRATIONS_EXECUCAO: undefined } }],
    ['sem BANCO_URL', { url: undefined }],
    ['sem a chave secreta', { chave: '' }],
  ])('recusa %s sem tocar no banco nem no Auth', async (_caso, mudanca) => {
    const banco = bancoSimulado();
    const auth = authSimulado();
    const feito = await rodar(mudanca, banco, auth);
    expect(feito.ok).toBe(false);
    expect(banco.entradas).toEqual([]);
    expect(auth.chamadas).toEqual([]);
  });
});

describe('primeira diretoria · o log é público', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['sucesso', {}, bancoSimulado(), authSimulado()],
    ['e-mail que não saiu', {}, bancoSimulado(), authSimulado({ recuperar: 500 })],
    ['diretoria existente', {}, bancoSimulado({ diretorias: 1 }), authSimulado()],
    ['gravação que falhou', {}, bancoSimulado({ falharGravacao: true }), authSimulado()],
    ['fora da produção', { url: URL_DE_HOMOLOGACAO }, bancoSimulado(), authSimulado()],
  ])('no caso de %s, nem o resultado nem o console trazem chave, senha, id ou e-mail', async (_caso, mudanca, banco, auth) => {
    const saidas: string[] = [];
    const guardar = (...partes: unknown[]) => void saidas.push(partes.map(String).join(' '));
    vi.spyOn(console, 'log').mockImplementation(guardar);
    vi.spyOn(console, 'error').mockImplementation(guardar);
    vi.spyOn(console, 'warn').mockImplementation(guardar);
    const feito = await rodar(mudanca, banco, auth);
    const texto = [JSON.stringify(feito), ...saidas].join('\n');
    for (const segredo of [CHAVE, SENHA_DO_BANCO, ID_DA_CONTA, 'dono@maxima.com.br', 'token']) {
      expect(texto.toLowerCase()).not.toContain(segredo.toLowerCase());
    }
  });
});

describe('primeira diretoria · e-mail e nome nunca passam pelo env do workflow', () => {
  const workflow = readFileSync(resolve(__dirname, '../../.github/workflows/criar-primeira-diretoria.yml'), 'utf8');

  it('nenhuma linha do YAML fora do bloco de inputs usa inputs.*', () => {
    const passos = workflow.slice(workflow.indexOf('jobs:'));
    expect(passos).not.toMatch(/inputs\./);
    expect(passos).not.toMatch(/github\.event\.inputs/);
  });

  it('lê e-mail e nome do evento do disparo', () => {
    const evento = JSON.stringify({ inputs: { email: 'a@b.com', nome: 'Ana' } });
    expect(lerPedidoDoEvento('/evento.json', () => evento)).toEqual({ email: 'a@b.com', nome: 'Ana' });
    expect(
      lerPedidoDoEvento('/sem-evento', () => {
        throw new Error('sem arquivo');
      }),
    ).toEqual({ email: undefined, nome: undefined });
  });

  it('mascara o e-mail (como digitado e normalizado) e o nome', () => {
    expect(linhasDeMascara({ email: ' Dono@Maxima.com ', nome: 'Dono da Máxima' })).toEqual([
      '::add-mask:: Dono@Maxima.com ',
      '::add-mask::Dono@Maxima.com',
      '::add-mask::dono@maxima.com',
      '::add-mask::Dono da Máxima',
    ]);
    expect(linhasDeMascara({ email: undefined, nome: '' })).toEqual([]);
  });
});

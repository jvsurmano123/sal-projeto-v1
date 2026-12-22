/** Roda o pré-portão num subprocesso, contra um repositório git temporário e uma API falsa local. */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./pre-portao-rfr.mjs', import.meta.url));
const CHECKS = [
  'mudancas',
  'verificacoes-rapidas',
  'qualidade',
  'testes',
  'build',
  'edge-functions',
  'banco',
  'backup',
];
const CHECKS_E2E = ['central-acesso', 'central-campo'];
const ADR_SEM_CHECKLIST = '# ADR 1\n\n## Decisão\n\nTexto.\n';
const PR = 7;

const repo = mkdtempSync(join(tmpdir(), 'pre-portao-'));
after(() => rmSync(repo, { recursive: true, force: true }));
const autor = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const env = { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', ...autor };
const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
git('init', '-q');
git('commit', '-q', '--allow-empty', '-m', 'base');
const BASE = git('rev-parse', 'HEAD');

const EXCECAO = {
  user: { login: 'jvsurmano123' },
  created_at: '2026-01-01T00:00:00Z',
  body: `<!-- pre-portao-rfr:excecao-tamanho:v1 -->
PR: #${PR}
Issue: SAA-1
Data UTC: 2026-01-01T00:00:00Z
Limite de linhas: 300
Justificativa: caso de teste
Escopo (arquivos autorizados):
- codigo.ts
`,
};

function criarHead(linhas, adr, arquivo) {
  git('checkout', '-q', '--detach', BASE);
  const arquivos = { [arquivo]: 'x;\n'.repeat(linhas), ...(adr && { 'docs/adr/0001-teste.md': adr }) };
  for (const [nome, texto] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(repo, nome)), { recursive: true });
    writeFileSync(join(repo, nome), texto);
  }
  git('add', '-A');
  git('commit', '-q', '-m', 'head');
  const total = Object.values(arquivos).join('').split('\n').length - 1;
  return { sha: git('rev-parse', 'HEAD'), nomes: Object.keys(arquivos), total };
}

async function rodar({
  linhas = 10,
  adr,
  arquivo = 'codigo.ts',
  corpo,
  checks = {},
  comentarios = [],
  headAtual,
} = {}) {
  const { sha, nomes, total } = criarHead(linhas, adr, arquivo);
  const valido = `SAA-1\n\nArquivos: ${nomes.length}\n+${total}/-0\nTestes: 1 passed\n\n## Checklist\n\n- [x] C1 critério: passou — \`node --test\`\n`;
  const files = nomes.map((filename) => ({ filename, status: 'added' }));
  const rotas = {
    [`/pulls/${PR}`]: { head: { sha: headAtual ?? sha }, base: { sha: BASE }, body: corpo ?? valido },
    [`/pulls/${PR}/files`]: files,
    [`/issues/${PR}/comments`]: comentarios,
    [`/pulls/${PR}/commits`]: [{ sha, parents: [{ sha: BASE }] }],
    [`/commits/${sha}`]: { files, commit: { committer: { date: '2026-01-02T00:00:00Z' } } },
    [`/commits/${sha}/check-runs`]: {
      check_runs: [...CHECKS, ...CHECKS_E2E].map((name, id) => {
        const conclusion = CHECKS_E2E.includes(name) ? 'skipped' : 'success';
        return { id, name, status: 'completed', conclusion, ...checks[name] };
      }),
    },
  };
  let consultas = 0;
  const api = createServer((req, res) => {
    const rota = req.url.split('?')[0].replace('/repos/dono/repo', '');
    if (rota.endsWith('/check-runs')) consultas += 1;
    res.writeHead(rotas[rota] ? 200 : 404).end(JSON.stringify(rotas[rota] ?? {}));
  });
  await new Promise((ok) => api.listen(0, '127.0.0.1', ok));
  const processo = spawn(process.execPath, [SCRIPT], {
    cwd: repo,
    env: {
      ...env,
      GITHUB_API_URL: `http://127.0.0.1:${api.address().port}`,
      GITHUB_REPOSITORY: 'dono/repo',
      GITHUB_TOKEN: 'falso',
      PR_NUMBER: String(PR),
      PR_HEAD_SHA: sha,
      PRE_PORTAO_WAIT_SECONDS: '0',
    },
  });
  let saida = '';
  for (const fluxo of [processo.stdout, processo.stderr]) fluxo.setEncoding('utf8').on('data', (t) => (saida += t));
  const exit = await new Promise((ok) => processo.on('close', ok));
  api.close();
  return { exit, saida, consultas };
}

function bloqueadoSemEsperar(r, ...mensagens) {
  for (const m of mensagens) assert.match(r.saida, m);
  assert.equal(r.exit, 1);
  assert.equal(r.consultas, 0, 'não pode consultar check-runs');
}

const PENDENTE = { mudancas: { status: 'in_progress', conclusion: null } };
const CORPO =
  /Falta link\/identificador da issue[\s\S]*Falta campo Arquivos[\s\S]*Falta campo Testes[\s\S]*Falta bloco de checklist/;
const TAMANHO = /linhas \(251–400\) sem exceção válida/;
const ADR = /falta o bloco ## Checklist de seções/;

test('C1 corpo inválido com CI pendente falha sem consultar checks', async () => {
  bloqueadoSemEsperar(await rodar({ corpo: 'nada', checks: PENDENTE }), CORPO);
});
test('C2 251 linhas sem exceção com CI pendente falha sem consultar checks', async () => {
  bloqueadoSemEsperar(await rodar({ linhas: 251, checks: PENDENTE }), /com 251 linhas/, TAMANHO);
});
test('C3 ADR sem checklist com CI pendente falha sem consultar checks', async () => {
  bloqueadoSemEsperar(await rodar({ adr: ADR_SEM_CHECKLIST, checks: PENDENTE }), ADR);
});
test('C4 corpo, tamanho e ADR inválidos saem na mesma execução', async () => {
  const r = await rodar({ corpo: 'nada', linhas: 251, adr: ADR_SEM_CHECKLIST });
  for (const m of [CORPO, TAMANHO, ADR]) assert.match(r.saida, m);
  assert.equal(r.exit, 1);
});
test('C5 tudo válido com check vermelho falha e cita o check', async () => {
  const r = await rodar({ checks: { qualidade: { conclusion: 'failure' } } });
  assert.match(r.saida, /CI obrigatório vermelho[^\n]*qualidade \(failure\)/);
  assert.equal(r.exit, 1);
});
test('C6 tudo válido com CI verde passa', async () => {
  const r = await rodar();
  assert.deepEqual([r.exit, r.consultas], [0, 1], r.saida);
});
test('C9 251 linhas com exceção válida segue para os checks', async () => {
  const r = await rodar({ linhas: 251, comentarios: [EXCECAO] });
  assert.deepEqual([r.exit, r.consultas], [0, 1], r.saida);
});
test('C10 head do PR mudado falha sem consultar checks', async () => {
  bloqueadoSemEsperar(await rodar({ headAtual: 'f'.repeat(40), checks: PENDENTE }), /Head do PR mudou/);
});
test('C12 mudança em apps/central com central-acesso skipped falha com E2E exigido', async () => {
  const r = await rodar({ arquivo: 'apps/central/x.ts', checks: { 'central-campo': { conclusion: 'success' } } });
  assert.match(r.saida, /CI obrigatório vermelho[^\n]*central-acesso \(skipped, exigido para a mudança\)/);
  assert.equal(r.exit, 1);
  assert.equal(r.consultas, 1);
});

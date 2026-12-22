/** Roda o pré-portão num subprocesso, contra um repositório git temporário e uma API falsa local. */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
const SECOES = ["Contexto e problema", "Decisão", "Alternativas consideradas", "Consequências e riscos", "Dados/PII", "Acesso e permissões", "Retenção e expurgo", "Rollback/reversão", "Dependências e impacto", "Plano de migração/adoção"];

const repo = mkdtempSync(join(tmpdir(), 'pre-portao-'));
after(() => rmSync(repo, { recursive: true, force: true }));
const autor = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const env = { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', ...autor };
const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
git('init', '-q');
git('commit', '-q', '--allow-empty', '-m', 'base');
const BASE = git('rev-parse', 'HEAD');

function criarHead(linhas, adr, arquivo) {
  git('checkout', '-q', '--detach', BASE);
  const arquivos = { [arquivo]: 'x;\n'.repeat(linhas), ...(adr && { 'docs/adr/0001-teste.md': adr }) };
  for (const [nome, texto] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(repo, nome)), { recursive: true });
    writeFileSync(join(repo, nome), texto);
  }
  git('add', '-A');
  git('commit', '-q', '-m', 'head');
  return { sha: git('rev-parse', 'HEAD'), nomes: Object.keys(arquivos) };
}

async function rodar({
  linhas = 10,
  adr,
  arquivo = 'codigo.ts',
  corpo = 'Issue: SAA-1',
  checks = {},
  headAtual,
  mudados,
} = {}) {
  const { sha, nomes } = criarHead(linhas, adr, arquivo);
  const files = nomes.map((filename) => ({ filename, status: 'added' }));
  const rotas = {
    [`/pulls/${PR}`]: { head: { sha: headAtual ?? sha }, base: { sha: BASE }, body: corpo, changed_files: mudados ?? files.length },
    [`/pulls/${PR}/files`]: files,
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
const CORPO = /Falta o identificador da issue \(SAA-xxx\)/;
const ADR = /falta o bloco ## Checklist de seções/;

test('C1 corpo inválido com CI pendente falha sem consultar checks', async () => {
  for (const corpo of ['nada', 'Closes #12', 'SAA-', null]) bloqueadoSemEsperar(await rodar({ corpo, checks: PENDENTE }), CORPO);
});
test('C3 ADR sem checklist com CI pendente falha sem consultar checks', async () => {
  bloqueadoSemEsperar(await rodar({ adr: ADR_SEM_CHECKLIST, checks: PENDENTE }), ADR);
});
test('C4 corpo e ADR inválidos saem na mesma execução', async () => {
  const r = await rodar({ corpo: 'nada', adr: ADR_SEM_CHECKLIST });
  for (const m of [CORPO, ADR]) assert.match(r.saida, m);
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
test('SAA-265 PR de 5000 linhas passa sem exceção nem formato de corpo', async () => {
  const r = await rodar({ linhas: 5000 });
  assert.deepEqual([r.exit, r.consultas], [0, 1], r.saida);
});
test('SAA-265 seção de ADR sem marcar bloqueia; ADR completo passa', async () => {
  const adr = `# ADR\n\n## Checklist de seções\n\n${SECOES.map((s) => `- [x] ${s}`).join('\n')}\n`;
  assert.equal((await rodar({ adr })).exit, 0);
  bloqueadoSemEsperar(await rodar({ adr: adr.replace('[x] Dados', '[ ] Dados') }), /seção "Dados\/PII" sem/);
});
test('SAA-265 cada check obrigatório ausente, pendente ou vermelho bloqueia', async () => {
  for (const nome of [...CHECKS, ...CHECKS_E2E])
    for (const estado of [{ name: 'outro' }, PENDENTE.mudancas, { conclusion: 'failure' }]) {
      const { exit, saida } = await rodar({ checks: { [nome]: estado } });
      assert.match(`${exit} ${saida}`, new RegExp(`^1 [^]*CI obrigatório (vermelho|pendente)[^\\n]*${nome}`));
    }
});
test('SAA-265 lista de arquivos incompleta bloqueia', async () =>
  bloqueadoSemEsperar(await rodar({ mudados: 3001 }), /A API listou 1 de 3001 arquivos/));
test('SAA-265 o workflow roda o script da main e não o do PR', () => {
  const wf = readFileSync(new URL('../workflows/pre-portao-rfr.yml', import.meta.url), 'utf8');
  assert.match(wf, /actions\/checkout@[^\n]*\n\s+with:\n\s+ref: main\b/);
  assert.equal(wf.match(/actions\/checkout@/g).length, 1);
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

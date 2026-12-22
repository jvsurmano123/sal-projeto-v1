import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { load } from 'js-yaml';
import { afterAll, describe, expect, it } from 'vitest';

const RAIZ = resolve(__dirname, '../..');
const WORKFLOW = '.github/workflows/testes-sob-demanda.yml';
const SCRIPT = '.github/scripts/alvo-da-prova-pesada.sh';
const TESTE = 'apps/central/tests/passeio/despesaAteOExtrato.spec.ts';
const texto = readFileSync(join(RAIZ, WORKFLOW), 'utf8');
const { permissions, jobs } = load(texto) as { permissions: unknown; jobs: Record<string, Record<string, unknown>> };
const repo = mkdtempSync(join(tmpdir(), 'prova-pesada-'));

function git(comando: string): string {
  const identidade = ['-c', 'user.name=teste', '-c', 'user.email=teste@example.com'];
  return spawnSync('git', [...identidade, ...comando.split(' ')], { cwd: repo, encoding: 'utf8' }).stdout.trim();
}

function pedir(ambiente: Record<string, string>) {
  const [saida, resumo] = [join(repo, 'saida.txt'), join(repo, 'resumo.txt')];
  for (const arquivo of [saida, resumo]) writeFileSync(arquivo, '');
  const pedido = { EVENTO: 'workflow_dispatch', SHA_DO_EVENTO: daMain, SUITE_PEDIDA: 'passeio', ALVO_PEDIDO: '' };
  const github = { GITHUB_OUTPUT: saida, GITHUB_STEP_SUMMARY: resumo, ARQUIVO_PEDIDO: '' };
  const env = { ...process.env, ...github, ...pedido, ...ambiente };
  const { status } = spawnSync('bash', [join(RAIZ, SCRIPT)], { cwd: repo, env });
  return { status, saida: readFileSync(saida, 'utf8'), resumo: readFileSync(resumo, 'utf8') };
}

const porBranch = (BRANCH: string, sha = daMain) => pedir({ EVENTO: 'push', BRANCH, SHA_DO_EVENTO: sha });
git('init -q -b main');
for (const arquivo of [WORKFLOW, SCRIPT, TESTE]) cpSync(join(RAIZ, arquivo), join(repo, arquivo));
git('add .');
git('commit -qm main');
const daMain = git('rev-parse HEAD');
git('update-ref refs/remotes/origin/main HEAD');
const deFora = git(`commit-tree -m fork ${daMain}^{tree}`);
afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe('Prova pesada: testes sob demanda no GitHub Actions (SAA-236)', () => {
  it('só lê o código, sem segredo nem environment, em runner do GitHub e com limite de tempo', () => {
    expect(permissions).toEqual({ contents: 'read' });
    expect(texto).not.toMatch(/secrets\b|environment:|permissions:[\s\S]*permissions:/);
    expect(texto).toContain('cancel-in-progress: true');
    for (const [id, job] of Object.entries(jobs)) {
      expect(`${id} ${String(job.name ?? id)}`).toMatch(/^remoto-\S+ remoto-/);
      expect(job['runs-on']).toBe('ubuntu-24.04');
      expect(job['timeout-minutes']).toBeLessThanOrEqual(30);
    }
  });

  it('nenhum comando recebe a entrada por interpolação', () => {
    const comandos = JSON.stringify(jobs).match(/"run":"(?:[^"\\]|\\.)*"/g) ?? [];
    expect(comandos.length).toBeGreaterThan(4);
    expect(comandos.filter((comando) => comando.includes('${{'))).toEqual([]);
  });

  it('a branch escolhe a suíte e o arquivo; o manual aceita SHA ou branch e divide o campo em dois', () => {
    const { saida, resumo } = porBranch('teste-remoto/passeio/despesaAteOExtrato/saa-1');
    expect(saida).toContain(`sha=${daMain}\ncaminho=tests/passeio/despesaAteOExtrato.spec.ts\n`);
    expect(saida).toContain('partes=[{"suite":"passeio","parte":"1/1"}]');
    expect(resumo).toMatch(new RegExp(`${daMain}[\\s\\S]*a receita é a mesma da`));
    for (const ALVO_PEDIDO of [daMain, 'main']) {
      const tudo = pedir({ SUITE_PEDIDA: 'tudo', ALVO_PEDIDO }).saida;
      expect(tudo).toContain(`sha=${daMain}`);
      expect(tudo.match(/"suite"/g)).toHaveLength(8);
    }
  });

  it.each([WORKFLOW, SCRIPT])('com %s alterado na branch, não vale como prova', (arquivo) => {
    writeFileSync(join(repo, arquivo), 'alterado');
    git('commit -qam altera');
    git('update-ref refs/remotes/origin/teste-remoto/passeio/x HEAD');
    expect(porBranch('teste-remoto/passeio/x', git('rev-parse HEAD')).resumo).toContain('não vale como prova');
    git(`reset -q --hard ${daMain}`);
  });

  it.each([
    ['branch sem nome', { EVENTO: 'push', BRANCH: 'teste-remoto/passeio' }],
    ['suíte fora da lista', { SUITE_PEDIDA: 'acesso nucleo' }],
    ['arquivo que não existe', { EVENTO: 'push', BRANCH: 'teste-remoto/passeio/nada/x' }],
    ['comando no arquivo', { ARQUIVO_PEDIDO: '$(id)' }],
    ['opção no lugar do alvo', { ALVO_PEDIDO: '--all' }],
    ['commit de fora do repositório', { ALVO_PEDIDO: deFora }],
  ])('recusa %s', (_caso, pedido) => {
    expect(pedir(pedido)).toEqual({ status: 2, saida: '', resumo: '' });
  });
});

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const raiz = resolve(__dirname, '../..');
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), 'utf8');
const publicar = ler('.github/workflows/publicar.yml');

const versaoDaCliDoSupabase = /^VERSAO_CLI=(.+)$/m.exec(ler('scripts/banco.sh'))?.[1] ?? '';
const versaoDaCliDaVercel = /vercel@(\d+\.\d+\.\d+)/.exec(publicar)?.[1] ?? '';

describe('D-998 · D-1004 · o workflow de publicação', () => {
  it('substitui os dois workflows antigos e dispara só à mão, na main', () => {
    expect(() => ler('.github/workflows/migrations-nucleo-producao.yml')).toThrow();
    expect(() => ler('.github/workflows/fumaca-central.yml')).toThrow();
    expect(publicar).toMatch(/^name: Publicar$/m);
    expect(publicar).toMatch(/^on:\n {2}workflow_dispatch:$/m);
    expect(publicar).not.toMatch(/workflow_run/);
    expect(publicar.match(/^ {6}[a-z_]+:$/gm)).toEqual(['      pular_homologacao:']);
    expect(publicar).toMatch(/if: \$\{\{ github\.ref == 'refs\/heads\/main' && !inputs\.pular_homologacao \}\}/);
  });

  it('roda em fila, sem cancelar a execução em curso', () => {
    expect(publicar).toMatch(/concurrency:\n\s+group: publicar-v2\n\s+cancel-in-progress: false/);
  });

  it('publica a homologação antes da produção, cada uma no seu environment', () => {
    expect(publicar).toMatch(/homologacao-avaliar:[\s\S]*?environment: homologacao/);
    expect(publicar).toMatch(/\n {2}homologacao:\n[\s\S]*?needs: \[homologacao-avaliar, homologacao-aprovar-destrutivas\]/);
    expect(publicar).toMatch(/\n {2}producao-avaliar:\n[\s\S]*?needs: homologacao\n/);
    expect(publicar).toMatch(/\n {2}producao:\n[\s\S]*?needs: \[producao-avaliar, producao-aprovar-destrutivas\]/);
    expect(publicar).toMatch(/environment: producao-destrutiva/);
  });

  it('a aprovação do dono vem antes de aplicar e o aplicador confere de novo', () => {
    expect(publicar).toMatch(/\n {2}homologacao-aprovar-destrutivas:\n[\s\S]*?needs\.homologacao-avaliar\.outputs\.atual == 'true' && needs\.homologacao-avaliar\.outputs\.destrutivas == 'true'/);
    expect(publicar).toMatch(/\n {2}producao-aprovar-destrutivas:\n[\s\S]*?needs\.producao-avaliar\.outputs\.destrutivas == 'true'/);
    expect(publicar).toContain(
      "MIGRATIONS_DESTRUTIVAS_APROVADAS: ${{ needs.homologacao-aprovar-destrutivas.result == 'success' }}",
    );
    expect(publicar).toContain(
      "MIGRATIONS_DESTRUTIVAS_APROVADAS: ${{ needs.producao-aprovar-destrutivas.result == 'success' }}",
    );
    expect(publicar.match(/scripts\/classificar-migrations\.mjs/g)).toHaveLength(2);
    expect(publicar.match(/scripts\/aplicar-migrations-nucleo\.mjs --aplicar/g)).toHaveLength(2);
  });

  it('aplica banco, funções e site, nessa ordem, no mesmo SHA', () => {
    const homologacao = publicar.slice(publicar.indexOf('\n  homologacao:'), publicar.indexOf('\n  producao-avaliar:'));
    const posicoes = [
      homologacao.indexOf('scripts/aplicar-migrations-nucleo.mjs --aplicar'),
      homologacao.indexOf('functions deploy'),
      homologacao.indexOf('vercel@'),
      homologacao.indexOf('test:fumaca'),
      homologacao.indexOf('scripts/sondar-funcoes.mjs'),
    ];
    expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
    expect(posicoes.every((posicao) => posicao > 0)).toBe(true);
    expect(publicar.match(/ref: \$\{\{ github\.sha \}\}/g)).toHaveLength(4);
    expect(publicar).toContain('SHA_DA_EXECUCAO: ${{ github.sha }}');
    expect(publicar).toContain('--meta sha_da_execucao="$SHA_DA_EXECUCAO"');
  });

  it('o site sobe pelo vercel deploy --prebuilt --prod, com a CLI fixada', () => {
    expect(versaoDaCliDaVercel).toMatch(/^\d+\.\d+\.\d+$/);
    expect(publicar.match(/vercel@\d+\.\d+\.\d+/g)).toEqual(
      Array.from({ length: 6 }, () => `vercel@${versaoDaCliDaVercel}`),
    );
    expect(publicar).toMatch(/vercel@\d+\.\d+\.\d+ pull --yes --environment=production/);
    expect(publicar).toMatch(/vercel@\d+\.\d+\.\d+ build --prod/);
    expect(publicar.match(/vercel@\d+\.\d+\.\d+ deploy --prebuilt --prod/g)).toHaveLength(2);
  });

  it('as funções sobem com a CLI do Supabase na versão do supabase/functions/README.md', () => {
    expect(versaoDaCliDoSupabase).toBe('2.122.1');
    expect(publicar).toContain(`supabase@${versaoDaCliDoSupabase} functions deploy`);
    expect(ler('supabase/functions/README.md')).toContain(versaoDaCliDoSupabase);
  });

  it('grava o Vault e expõe o schema central nos dois ambientes', () => {
    expect(publicar.match(/scripts\/gravar-vault-do-pg-net\.mjs/g)).toHaveLength(2);
    expect(publicar.match(/scripts\/expor-schema-central\.mjs/g)).toHaveLength(2);
  });

  it('a fumaça só roda com os segredos e, sem eles, o aviso aparece', () => {
    expect(publicar.match(/id: tem_fumaca/g)).toHaveLength(2);
    expect(publicar.match(/presente=true/g)).toHaveLength(2);
    expect(publicar.match(/steps\.tem_fumaca\.outputs\.presente/g)).toHaveLength(4);
    expect(publicar.match(/::warning::/g)?.length).toBe(5);
    expect(publicar).toContain('FUMACA_URL: ${{ steps.site.outputs.endereco }}');
  });

  it('os segredos FUMACA_* ficam só no passo que os lê', () => {
    const linhas = publicar.split('\n');
    const comSegredo = linhas.filter((linha) => /FUMACA_(EMAIL|SENHA|SEGREDO_TOTP): \$\{\{ secrets\./.test(linha));
    expect(comSegredo).toHaveLength(12);
    expect(publicar).not.toMatch(/^\s{4}env:\n(?:.*\n)*?\s+FUMACA_EMAIL: \$\{\{ secrets/m);
  });

  it('roda com pipefail, para o tee não esconder a falha do deploy', () => {
    expect(publicar).toMatch(/defaults:\n\s+run:\n\s+shell: bash/);
    expect(publicar).toContain(`endereco="$(grep -Eo 'https://[^ ]+\\.vercel\\.app' "$RUNNER_TEMP/site.txt" | tail -n1)"`);
    expect(publicar).toContain('if [ -z "$endereco" ]; then');
    expect(publicar).toContain('::error::');
  });

  it('confere a cota diária da Vercel antes de mexer no banco, em cada ambiente', () => {
    const homologacao = publicar.slice(publicar.indexOf('\n  homologacao:'), publicar.indexOf('\n  producao-avaliar:'));
    const producao = publicar.slice(publicar.indexOf('\n  producao:'));
    for (const [trecho, necessarios] of [
      [homologacao, 2],
      [producao, 1],
    ] as const) {
      const cota = trecho.indexOf(`node scripts/cota-de-deploys-na-vercel.mjs ${necessarios}`);
      expect(cota).toBeGreaterThan(0);
      expect(cota).toBeLessThan(trecho.indexOf('scripts/aplicar-migrations-nucleo.mjs --aplicar'));
    }
  });

  it('o limite diário da Vercel vira um erro com a causa, e o código do deploy não se perde no tee', () => {
    expect(publicar.match(/codigo="\$\{PIPESTATUS\[0\]\}"/g)).toHaveLength(2);
    expect(publicar.match(/grep -q 'api-deployments-free-per-day'/g)).toHaveLength(2);
    expect(publicar.match(/2>"\$RUNNER_TEMP\/site-erro\.txt" \| tee "\$RUNNER_TEMP\/site\.txt"/g)).toHaveLength(2);
  });

  it('só publica quando a execução ainda é a ponta da main', () => {
    expect(publicar).toMatch(/id: ponta/);
    expect(publicar).toContain('git ls-remote origin refs/heads/main');
    expect(publicar).toContain('echo "atual=false" >> "$GITHUB_OUTPUT"');
    expect(publicar).toContain("needs.homologacao-avaliar.outputs.atual == 'true'");
    expect(publicar).toContain("needs.producao-avaliar.outputs.destrutivas == 'true'");
    expect(publicar).toMatch(/if: \$\{\{ steps\.ponta\.outputs\.atual == 'true' \}\}/);
  });

  it('cada job de publicação confere de novo a ponta da main depois do checkout', () => {
    expect(publicar.match(/name: Conferir de novo se a execução é a ponta da main/g)).toHaveLength(2);
    expect(publicar.match(/uma run antiga não publica; a execução da ponta cobre\./g)).toHaveLength(3);
    const recortes: Array<[string, string]> = [
      ['\n  homologacao:\n', '\n  producao-avaliar:\n'],
      ['\n  producao:\n', ''],
    ];
    for (const [inicio, fim] of recortes) {
      const de = publicar.indexOf(inicio);
      const ate = fim === '' ? publicar.length : publicar.indexOf(fim);
      const job = publicar.slice(de, ate);
      const checkout = job.indexOf('actions/checkout@');
      const reconferencia = job.indexOf('Conferir de novo se a execução é a ponta da main');
      expect(checkout, inicio).toBeGreaterThan(-1);
      expect(reconferencia, inicio).toBeGreaterThan(checkout);
      expect(job.slice(0, reconferencia), inicio).not.toContain('scripts/aplicar-migrations-nucleo.mjs');
    }
  });

  it('nenhum job depende do success() implícito: todo needs tem if explícito com !cancelled()', () => {
    const jobs = new Map<string, string>();
    let dentroDeJobs = false;
    let atual: string | undefined;
    for (const linha of publicar.split('\n')) {
      if (/^jobs:\s*$/.test(linha)) {
        dentroDeJobs = true;
        continue;
      }
      if (!dentroDeJobs) continue;
      const cabecalho = /^ {2}([a-z][\w-]*):\s*$/.exec(linha);
      if (cabecalho !== null) {
        atual = cabecalho[1];
        jobs.set(atual, '');
        continue;
      }
      if (atual !== undefined) jobs.set(atual, `${jobs.get(atual)}\n${linha}`);
    }

    const comNeeds = [...jobs.entries()].filter(([, corpo]) => /^ {4}needs:/m.test(corpo));
    expect(comNeeds.map(([nome]) => nome).sort()).toEqual([
      'homologacao',
      'homologacao-aprovar-destrutivas',
      'producao',
      'producao-aprovar-destrutivas',
      'producao-avaliar',
    ]);

    for (const [nome, corpo] of comNeeds) {
      const condicao = /^ {4}if: (.+)$/m.exec(corpo)?.[1] ?? '';
      expect(condicao, `${nome} precisa de if com !cancelled()`).toContain('!cancelled()');
      expect(condicao, `${nome} precisa checar o resultado do job anterior`).toMatch(/needs\.[\w-]+\.result/);
      const necessarios = (/^ {4}needs: (.+)$/m.exec(corpo)?.[1] ?? '')
        .replace(/[[\]]/g, '')
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item !== '');
      for (const anterior of necessarios) {
        if (anterior.endsWith('-aprovar-destrutivas')) {
          expect(condicao, `${nome} precisa aceitar ${anterior} pulado`).toContain(
            `needs.${anterior}.result == 'skipped'`,
          );
        }
      }
    }
  });

  it('a produção avalia logo depois da homologação, mesmo sem aprovação destrutiva', () => {
    const producaoAvaliar = publicar.slice(
      publicar.indexOf('\n  producao-avaliar:\n'),
      publicar.indexOf('\n  producao-aprovar-destrutivas:\n'),
    );
    expect(producaoAvaliar).toContain('needs: homologacao');
    expect(producaoAvaliar).toContain(
      "if: ${{ !cancelled() && (needs.homologacao.result == 'success' || (inputs.pular_homologacao && needs.homologacao.result == 'skipped' && github.ref == 'refs/heads/main')) }}",
    );
    expect(producaoAvaliar).not.toMatch(/^ {4}if: \$\{\{ success\(\)/m);
  });

  it('respeita o cancelamento do dono e não usa always()', () => {
    expect(publicar).not.toContain('always()');
    expect(publicar.match(/!cancelled\(\)/g)).toHaveLength(5);
  });

  it('pula o site da produção quando o projeto está pausado, com aviso', () => {
    expect(publicar).toMatch(/id: pausado/);
    expect(publicar).toContain('node scripts/estado-do-site-na-vercel.mjs');
    expect(publicar).toContain('::warning::Site de produção pausado (D-1002): banco e funções publicados, site pulado');
    expect(publicar.match(/success\(\) && steps\.pausado\.outputs\.pausado == 'false'/g)?.length).toBe(8);
    expect(publicar).not.toMatch(/steps\.pausado\.outputs\.pausado != 'true'/);
  });

  it('o build e o deploy do site de produção só rodam com o projeto ativo', () => {
    const producao = publicar.slice(publicar.indexOf('\n  producao:'));
    for (const nome of ['Build do site no Actions', 'Publicar o site com o SHA da execução']) {
      const trecho = producao.slice(producao.indexOf(`name: ${nome}`));
      expect(trecho.slice(0, 400), nome).toContain(
        "if: ${{ success() && steps.pausado.outputs.pausado == 'false' }}",
      );
    }
  });

  it('cada ambiente publica o site uma vez por execução', () => {
    const homologacao = publicar.slice(publicar.indexOf('\n  homologacao:'), publicar.indexOf('\n  producao-avaliar:'));
    const producao = publicar.slice(publicar.indexOf('\n  producao:'));
    expect(homologacao.match(/vercel@\d+\.\d+\.\d+ deploy --prebuilt --prod/g)).toHaveLength(1);
    expect(producao.match(/vercel@\d+\.\d+\.\d+ deploy --prebuilt --prod/g)).toHaveLength(1);
    expect(publicar).not.toMatch(/matrix:|max-parallel|continue-on-error/);
  });

  it('o disparo é só na main e a consulta do Vault mostra só o SQLSTATE', () => {
    expect(publicar).toContain("github.ref == 'refs/heads/main'");
    expect(publicar.match(/git ls-remote origin refs\/heads\/main/g)).toHaveLength(4);
    expect(ler('scripts/gravar-vault-do-pg-net.mjs')).toContain('SQLSTATE');
  });

  it('não lê o segredo antigo PRODUCAO_BANCO_URL', () => {
    expect(publicar).not.toContain('PRODUCAO_BANCO_URL');
    expect(publicar.match(/secrets\.BANCO_URL/g)).toHaveLength(7);
    expect(publicar).toContain('vars.SUPABASE_PROJECT_REF');
  });

  it('a Central não publica pelo Git e a raiz continua publicando o app atual', () => {
    const central = JSON.parse(ler('apps/central/vercel.json')) as {
      ignoreCommand?: string;
      git?: { deploymentEnabled?: unknown };
    };
    expect(central.ignoreCommand).toBeUndefined();
    expect(central.git?.deploymentEnabled).toBe(false);

    const raiz = JSON.parse(ler('vercel.json')) as {
      ignoreCommand?: string;
      git?: { deploymentEnabled?: unknown };
    };
    expect(raiz.ignoreCommand).toBeDefined();
    expect(raiz.git?.deploymentEnabled).toEqual({ '*': false, '**': false, main: true });
  });

  it('pular_homologacao publica direto na produção, com as mesmas travas', () => {
    expect(publicar).toMatch(
      /pular_homologacao:\n {8}description: .+\n {8}type: boolean\n {8}default: false\n/,
    );
    expect(publicar).toContain("if: ${{ github.ref == 'refs/heads/main' && !inputs.pular_homologacao }}");
    const producaoAvaliar = publicar.slice(
      publicar.indexOf('\n  producao-avaliar:\n'),
      publicar.indexOf('\n  producao-aprovar-destrutivas:\n'),
    );
    const ponta = producaoAvaliar.indexOf('name: Conferir se a execução sem homologação é a ponta da main');
    expect(producaoAvaliar.slice(ponta, ponta + 200)).toContain('if: ${{ inputs.pular_homologacao }}');
    const producao = publicar.slice(publicar.indexOf('\n  producao:'));
    expect(producao).toContain('Conferir de novo se a execução é a ponta da main');
    expect(producao).toContain('node scripts/cota-de-deploys-na-vercel.mjs 1');
    expect(producao).toContain('node scripts/sondar-funcoes.mjs');
    expect(publicar).toMatch(/\n {2}producao-aprovar-destrutivas:\n[\s\S]*?environment: producao-destrutiva/);
  });

  it('as conferências do checklist rodam na produção antes de classificar e de aplicar', () => {
    const producaoAvaliar = publicar.slice(
      publicar.indexOf('\n  producao-avaliar:\n'),
      publicar.indexOf('\n  producao-aprovar-destrutivas:\n'),
    );
    const conferir = producaoAvaliar.indexOf('run: node scripts/conferir-antes-da-producao.mjs');
    expect(conferir).toBeGreaterThan(0);
    expect(conferir).toBeLessThan(producaoAvaliar.indexOf('scripts/classificar-migrations.mjs'));
    expect(producaoAvaliar.slice(producaoAvaliar.lastIndexOf('- name:', conferir), conferir)).toContain(
      'MIGRATIONS_AMBIENTE: producao',
    );
    expect(publicar.match(/scripts\/conferir-antes-da-producao\.mjs/g)).toHaveLength(1);
  });
});

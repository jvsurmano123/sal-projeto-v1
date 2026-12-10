import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

type Regra = { name: string; severity: string };
type Violacao = { rule: { name: string; severity: string }; from: string; to: string };
type Resultado = {
  status: number | null;
  violacoes: Violacao[];
  dependencias: number;
  modulos: string[];
};

const raiz = resolve(__dirname, '../..');
const configuracao = join(raiz, '.dependency-cruiser.json');
const binarioDoDepcruise = join(raiz, 'node_modules/dependency-cruiser/bin/dependency-cruiser.mjs');
const lerTexto = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');
const scripts = (JSON.parse(lerTexto('package.json')) as { scripts: Record<string, string> }).scripts;
const regras = (JSON.parse(lerTexto('.dependency-cruiser.json')) as { forbidden: Regra[] }).forbidden;

const argumentosDoScript = (nome: string) => {
  const [programa, ...argumentos] = scripts[nome].split(' ');
  expect(programa).toBe('depcruise');
  return argumentos.map((argumento) => (argumento === '.dependency-cruiser.json' ? configuracao : argumento));
};

const pastasCruzadas = ['packages', 'apps/central', 'supabase/functions'];

const montarArvore = (arquivos: Record<string, string>, atalhos: Record<string, string> = {}) => {
  const pasta = mkdtempSync(join(tmpdir(), 'arquitetura-'));
  for (const destino of pastasCruzadas) mkdirSync(join(pasta, destino), { recursive: true });
  for (const [caminho, conteudo] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(pasta, caminho)), { recursive: true });
    writeFileSync(join(pasta, caminho), conteudo);
  }
  for (const [atalho, alvo] of Object.entries(atalhos)) {
    mkdirSync(dirname(join(pasta, atalho)), { recursive: true });
    symlinkSync(alvo, join(pasta, atalho), 'dir');
  }
  return pasta;
};

const rodarDepcruise = (pasta: string, extras: string[]) =>
  spawnSync(process.execPath, [binarioDoDepcruise, ...argumentosDoScript('arquitetura'), ...extras], {
    cwd: pasta,
    encoding: 'utf8',
  });

const rodarArquitetura = (pasta: string): Resultado => {
  const saida = JSON.parse(rodarDepcruise(pasta, ['--output-type', 'json']).stdout) as {
    modules: { source: string }[];
    summary: { violations: Violacao[]; totalDependenciesCruised: number };
  };
  return {
    status: rodarDepcruise(pasta, []).status,
    violacoes: saida.summary.violations,
    dependencias: saida.summary.totalDependenciesCruised,
    modulos: saida.modules.map((modulo) => modulo.source),
  };
};

const pacoteFalso = (nome: string, entrada: string) =>
  JSON.stringify({ name: nome, version: '0.0.0', type: 'module', exports: { '.': entrada } });

const arvoreProibida = {
  'packages/dominio/src/usa-node.ts': "import { readFileSync } from 'node:fs';\nexport const ler = readFileSync;\n",
  'packages/dominio/src/ciclo-a.ts': "import { b } from './ciclo-b';\nexport const a = () => b;\n",
  'packages/dominio/src/ciclo-b.ts': "import { a } from './ciclo-a';\nexport const b = () => a;\n",
  'packages/dominio/src/regra.ts': 'export const regra = 1;\n',
  'packages/aplicacao/src/usa-supabase.ts':
    "import { createClient } from '@supabase/supabase-js';\nexport const cliente = createClient;\n",
  'packages/aplicacao/src/caso.ts': 'export const caso = 1;\n',
  'packages/contratos/src/usa-aplicacao.ts': "import { caso } from '../../aplicacao/src/caso';\nexport const c = caso;\n",
  'packages/contratos/src/usa-app.ts': "import { rotas } from '../../../apps/central/src/app/rotas';\nexport const r = rotas;\n",
  'packages/ui/src/usa-dominio.ts': "import { regra } from '../../dominio/src/regra';\nexport const u = regra;\n",
  'apps/central/src/plataforma/supabase.ts': 'export const banco = 1;\n',
  'apps/central/src/app/rotas.ts': "import { banco } from '../plataforma/supabase';\nexport const rotas = banco;\n",
  'apps/central/src/app/usa-legado.ts': "import { legado } from '../../../../src/legado';\nexport const l = legado;\n",
  'apps/central/src/main.tsx': "import './app/aplicacao';\nimport './app/usa-testes';\n",
  'apps/central/src/app/aplicacao.ts':
    "import { exemplos } from '../plataforma/memoria/exemplos';\nexport const aplicacao = exemplos;\n",
  'apps/central/src/app/usa-testes.ts':
    "import { testes } from '@central/aplicacao/testes';\nexport const t = testes;\n",
  'apps/central/src/plataforma/memoria/exemplos/index.ts': 'export const exemplos = 1;\n',
  'packages/aplicacao/package.json': JSON.stringify({
    name: '@central/aplicacao',
    version: '0.0.0',
    type: 'module',
    exports: { '.': './src/index.ts', './testes': './src/testes/index.ts' },
  }),
  'packages/aplicacao/src/index.ts': 'export const aplicacao = 1;\n',
  'packages/aplicacao/src/testes/index.ts': 'export const testes = 1;\n',
  'apps/central/src/funcionalidades/carteira/telas/Tela.ts':
    "import { banco } from '../../../plataforma/supabase';\nexport const tela = banco;\n",
  'apps/central/src/funcionalidades/carteira/dados/consulta.ts':
    "import { banco } from '../../../plataforma/supabase';\nexport const consulta = banco;\n",
  'supabase/functions/_compartilhado/adaptadores/banco.ts': 'export const adaptador = 1;\n',
  'supabase/functions/lancar/index.ts':
    "import { adaptador } from '../_compartilhado/adaptadores/banco';\nexport const lancar = adaptador;\n",
  'supabase/functions/_compartilhado/servir.ts':
    "import { adaptador } from './adaptadores/banco';\nexport const servir = adaptador;\n",
  'src/legado.ts': 'export const legado = 1;\n',
  'apps/central/src/app/apoioDeTeste.ts': 'export const apoio = 1;\n',
  'apps/central/src/app/usa-apoio-de-teste.ts':
    "import { apoio } from './apoioDeTeste';\nexport const u = apoio;\n", 
  'node_modules/@supabase/supabase-js/package.json': pacoteFalso('@supabase/supabase-js', './index.js'),
  'node_modules/@supabase/supabase-js/index.js': 'export const createClient = () => 1;\n',
};

const arvorePermitida = {
  'packages/dominio/package.json': pacoteFalso('@central/dominio', './src/index.ts'),
  'packages/dominio/src/index.ts': "export { regra } from './regra';\n",
  'packages/dominio/src/regra.ts': 'export const regra = 1;\n',
  'packages/dominio/src/regra.test.ts': "import { it } from 'vitest';\nimport { regra } from './regra';\nit('regra', () => regra);\n",
  'packages/dominio/vitest.config.ts': "import { it } from 'vitest';\nexport const configuracao = it;\n",
  'node_modules/vitest/package.json': pacoteFalso('vitest', './index.js'),
  'node_modules/vitest/index.js': 'export const it = () => 1;\n',
  'packages/aplicacao/src/caso.ts': "import { regra } from '@central/dominio';\nexport const caso = regra;\n",
  'packages/contratos/src/esquema.ts': "import { regra } from '../../dominio/src/regra';\nexport const esquema = regra;\n",
  'packages/ui/src/botao.ts': 'export const botao = 1;\n',
  'apps/central/src/plataforma/supabase.ts': 'export const banco = 1;\n',
  'apps/central/src/plataforma/leitura/consulta.ts': "import { banco } from '../supabase';\nexport const ler = banco;\n",
  'apps/central/src/app/composicao.ts':
    "import { banco } from '../plataforma/supabase';\nimport { caso } from '../../../../packages/aplicacao/src/caso';\nexport const composicao = [banco, caso];\n",
  'apps/central/src/funcionalidades/carteira/dados/consulta.ts':
    "import { ler } from '../../../plataforma/leitura/consulta';\nexport const consulta = ler;\n",
  'apps/central/src/funcionalidades/carteira/telas/Tela.ts':
    "import { consulta } from '../dados/consulta';\nexport const tela = consulta;\n",
  'supabase/functions/_compartilhado/adaptadores/banco.ts': 'export const adaptador = 1;\n',
  'supabase/functions/_compartilhado/composicao.ts':
    "import { adaptador } from './adaptadores/banco';\nexport const composicao = adaptador;\n",
  'supabase/functions/lancar/index.ts':
    "import { composicao } from '../_compartilhado/composicao';\nexport const lancar = composicao;\n",
};

const casosProibidos = [
  { regra: 'dominio-sem-dependencias', de: 'packages/dominio/src/usa-node.ts', para: /fs$/ },
  {
    regra: 'aplicacao-so-conhece-dominio',
    de: 'packages/aplicacao/src/usa-supabase.ts',
    para: /^node_modules\/@supabase\/supabase-js\//,
  },
  {
    regra: 'contratos-nao-conhece-aplicacao',
    de: 'packages/contratos/src/usa-aplicacao.ts',
    para: /^packages\/aplicacao\/src\/caso\.ts$/,
  },
  { regra: 'ui-sem-regra', de: 'packages/ui/src/usa-dominio.ts', para: /^packages\/dominio\/src\/regra\.ts$/ },
  { regra: 'pacote-nao-conhece-app', de: 'packages/contratos/src/usa-app.ts', para: /^apps\/central\/src\/app\/rotas\.ts$/ },
  {
    regra: 'tela-nao-ve-plataforma',
    de: 'apps/central/src/funcionalidades/carteira/telas/Tela.ts',
    para: /^apps\/central\/src\/plataforma\/supabase\.ts$/,
  },
  {
    regra: 'dados-so-le-pela-leitura',
    de: 'apps/central/src/funcionalidades/carteira/dados/consulta.ts',
    para: /^apps\/central\/src\/plataforma\/supabase\.ts$/,
  },
  {
    regra: 'so-composicao-liga-adaptadores',
    de: 'apps/central/src/app/rotas.ts',
    para: /^apps\/central\/src\/plataforma\/supabase\.ts$/,
  },
  {
    regra: 'composicao-de-producao-sem-exemplo',
    de: 'apps/central/src/main.tsx',
    para: /^apps\/central\/src\/plataforma\/memoria\/exemplos\/index\.ts$/,
  },
  {
    regra: 'composicao-de-producao-sem-exemplo',
    de: 'apps/central/src/main.tsx',
    para: /^packages\/aplicacao\/src\/testes\/index\.ts$/,
  },
  {
    regra: 'function-usa-composicao',
    de: 'supabase/functions/lancar/index.ts',
    para: /^supabase\/functions\/_compartilhado\/adaptadores\/banco\.ts$/,
  },
  { regra: 'central-sem-legado', de: 'apps/central/src/app/usa-legado.ts', para: /^src\/legado\.ts$/ },
  {
    regra: 'producao-sem-apoio-de-teste',
    de: 'apps/central/src/app/usa-apoio-de-teste.ts',
    para: /^apps\/central\/src\/app\/apoioDeTeste\.ts$/,
  },
  { regra: 'sem-ciclos', de: 'packages/dominio/src/ciclo-a.ts', para: /^packages\/dominio\/src\/ciclo-b\.ts$/ },
];

type CasoAgrupado = { readonly regra: string; readonly de: string; readonly esperadas: ReadonlyArray<RegExp> };

const casosAgrupados: ReadonlyArray<CasoAgrupado> = (() => {
  const grupos = new Map<string, { regra: string; de: string; esperadas: RegExp[] }>();
  for (const caso of casosProibidos) {
    const chave = `${caso.regra}|${caso.de}`;
    const grupo = grupos.get(chave) ?? { regra: caso.regra, de: caso.de, esperadas: [] };
    grupo.esperadas.push(caso.para);
    grupos.set(chave, grupo);
  }
  return [...grupos.values()];
})();

let pastaProibida = '';
let pastaPermitida = '';
let proibida: Resultado;
let permitida: Resultado;

beforeAll(() => {
  pastaProibida = montarArvore(arvoreProibida, {
    'node_modules/@central/aplicacao': '../../packages/aplicacao',
  });
  pastaPermitida = montarArvore(arvorePermitida, {
    'packages/aplicacao/node_modules/@central/dominio': '../../../dominio',
  });
  proibida = rodarArquitetura(pastaProibida);
  permitida = rodarArquitetura(pastaPermitida);
}, 60_000);

afterAll(() => {
  for (const pasta of [pastaProibida, pastaPermitida]) if (pasta) rmSync(pasta, { recursive: true, force: true });
});

describe('ADR 0010 seção 9 · ENG-012 · ENG-210 · as 13 regras de fronteira no dependency-cruiser', () => {
  it('a configuração tem exatamente as 13 regras da ADR 0010 e do A6, todas como erro', () => {
    expect([...new Set(casosProibidos.map((caso) => caso.regra))]).toEqual(regras.map((regra) => regra.name));
    expect(regras.every((regra) => regra.severity === 'error')).toBe(true);
  });

  it.each(casosAgrupados)('$regra: a importação proibida de $de vira erro', ({ regra, de, esperadas }) => {
    const achadas = proibida.violacoes.filter((violacao) => violacao.rule.name === regra && violacao.from === de);
    const destinos = achadas.map((violacao) => violacao.to).sort();
    expect(destinos).toHaveLength(esperadas.length);
    for (const esperada of esperadas) expect(destinos).toContainEqual(expect.stringMatching(esperada));
    expect(achadas[0].rule.severity).toBe('error');
  });

  it('ENG-214 · fora da composição, nem o _compartilhado das functions importa os adaptadores', () => {
    const achadas = proibida.violacoes.filter(
      (violacao) =>
        violacao.rule.name === 'function-usa-composicao' &&
        violacao.from === 'supabase/functions/_compartilhado/servir.ts',
    );
    expect(achadas.map((violacao) => violacao.to)).toEqual(['supabase/functions/_compartilhado/adaptadores/banco.ts']);
  });

  it('ENG-225 · a aplicação importando @supabase/supabase-js faz o passo arquitetura falhar', () => {
    expect(proibida.status).not.toBe(0);
  });

  it('ENG-012 · ENG-101 · as importações permitidas passam sem violação e são de fato seguidas, inclusive o vitest nos testes do domínio', () => {
    expect(permitida.violacoes).toEqual([]);
    expect(permitida.status).toBe(0);
    expect(permitida.dependencias).toBe(13);
    expect(permitida.modulos).toContain('packages/dominio/src/index.ts');
  });
});

describe('ADR 0010 seção 9 · passo arquitetura no CI e desenho das dependências', () => {
  it('pnpm arquitetura cruza packages, apps/central e supabase/functions com a configuração da ADR', () => {
    expect(scripts.arquitetura).toBe(
      'depcruise packages apps/central supabase/functions --config .dependency-cruiser.json',
    );
  });

  it('pnpm arquitetura:desenho gera o desenho das mesmas pastas em mermaid', () => {
    expect(scripts['arquitetura:desenho']).toBe(`${scripts.arquitetura} --output-type mermaid`);
  });

  it('o CI roda pnpm arquitetura num passo bloqueante do job verificacoes-rapidas', () => {
    const job = /^ {2}verificacoes-rapidas:\n((?: {4}.*\n|\n)+)/m.exec(lerTexto('.github/workflows/ci.yml'))?.[1] ?? '';
    expect(job.match(/^\s+run: pnpm arquitetura$/gm)).toHaveLength(1);
    expect(job).not.toContain('continue-on-error');
  });

  it('ENG-206 · o dependency-cruiser entra com versão exata', () => {
    const pacote = JSON.parse(lerTexto('package.json')) as { devDependencies: Record<string, string> };
    expect(pacote.devDependencies['dependency-cruiser']).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

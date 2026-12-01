import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { compile } from 'tailwindcss';

type Tema = 'claro' | 'escuro';

const raiz = resolve(__dirname, '../..');
const lerTexto = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');

const ARQUIVO_DE_TEMA = 'packages/ui/src/tema.css';
const css = lerTexto(ARQUIVO_DE_TEMA);

const bloco = (abertura: string) => {
  const inicio = css.indexOf(`\n${abertura} {\n`);
  if (inicio === -1) throw new Error(`bloco ${abertura} não encontrado em ${ARQUIVO_DE_TEMA}`);
  const corpo = css.slice(inicio + abertura.length + 4);
  return corpo.slice(0, corpo.indexOf('\n}'));
};

const variaveis = (texto: string) =>
  new Map([...texto.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map(([, nome, valor]) => [nome ?? '', (valor ?? '').trim()]));

const doTema = { claro: variaveis(bloco(':root')), escuro: variaveis(bloco('.dark')) };
const doThemeInline = variaveis(`\n${bloco('@theme inline')}`);

const COMUNS_AOS_DOIS_TEMAS = ['--raio', '--veu'];

const valor = (tema: Tema, nome: string): string => {
  const bruto = COMUNS_AOS_DOIS_TEMAS.includes(nome) ? doTema.claro.get(nome) : doTema[tema].get(nome);
  if (bruto === undefined) throw new Error(`${nome} não existe no tema ${tema}`);
  const referencia = /^var\((--[\w-]+)\)$/.exec(bruto);
  return referencia?.[1] ? valor(tema, referencia[1]) : bruto;
};

const luminancia = (hex: string) => {
  const canais = (hex.replace('#', '').match(/../g) ?? []).map((par) => parseInt(par, 16) / 255);
  const [r = 0, g = 0, b = 0] = canais.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contraste = (tema: Tema, frente: string, fundo: string) => {
  const [maior, menor] = [luminancia(valor(tema, frente)), luminancia(valor(tema, fundo))].sort((a, b) => b - a);
  return ((maior ?? 0) + 0.05) / ((menor ?? 0) + 0.05);
};

const temas: Tema[] = ['claro', 'escuro'];
const estadosDeStatus = ['ok', 'warning', 'danger', 'info', 'estimated', 'offline', 'conflict', 'syncing'] as const;
const seriesDeGrafico = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'] as const;

describe('ENG-162 · os tokens moram num arquivo de tema só, usado pelo apps/central e pelo Storybook', () => {
  it('o @central/ui exporta o tema em @central/ui/tema.css', () => {
    const pacote = JSON.parse(lerTexto('packages/ui/package.json')) as { exports: Record<string, string> };
    expect(pacote.exports['./tema.css']).toBe('./src/tema.css');
  });

  it('o arquivo de tema do apps/central importa o Tailwind e o tema do @central/ui', () => {
    const linhas = lerTexto('apps/central/src/index.css').split('\n').map((linha) => linha.trim());
    expect(linhas).toContain("@import 'tailwindcss';");
    expect(linhas).toContain("@import '@central/ui/tema.css';");
  });

  it('o apps/central gera as classes usadas pelos componentes do @central/ui', () => {
    const linhas = lerTexto('apps/central/src/index.css').split('\n').map((linha) => linha.trim());
    expect(linhas).toContain("@source '../../../packages/ui/src';");
  });

  it('o app da Central carrega o tema: main.tsx importa o index.css e o Vite roda o Tailwind', () => {
    expect(lerTexto('apps/central/src/main.tsx')).toContain("import './index.css';");
    expect(lerTexto('apps/central/vite.config.ts')).toMatch(/plugins: \[[^\]]*tailwindcss\(\)/);
  });

  it('o Storybook carrega o mesmo arquivo de tema', () => {
    expect(lerTexto('packages/ui/.storybook/estilos.css')).toContain("@import '../src/tema.css';");
  });
});

const carregarFolha = (id: string, base: string) => {
  const caminho = id === 'tailwindcss' ? join(raiz, 'node_modules/tailwindcss/index.css') : resolve(base, id);
  return Promise.resolve({ path: caminho, base: dirname(caminho), content: readFileSync(caminho, 'utf8') });
};

const compilarClasses = async (classes: string[]) => {
  const entrada = `@import 'tailwindcss';\n@import './${ARQUIVO_DE_TEMA}';`;
  const compilador = await compile(entrada, { base: raiz, loadStylesheet: carregarFolha });
  return compilador.build(classes);
};

describe('D-850 · raio 0 px em tudo', () => {
  it('--raio vale 0px e o --radius do Tailwind aponta para ele', () => {
    expect(valor('claro', '--raio')).toBe('0px');
    expect(doThemeInline.get('--radius')).toBe('var(--raio)');
  });

  it('toda escala de raio do Tailwind (rounded-xs a rounded-4xl) aponta para --raio', () => {
    const escalas = [...doThemeInline].filter(([nome]) => nome.startsWith('--radius-'));
    expect(escalas.map(([nome]) => nome)).toEqual(
      ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl'].map((tamanho) => `--radius-${tamanho}`),
    );
    expect(escalas.every(([, escala]) => escala === 'var(--raio)')).toBe(true);
  });

  it('no CSS compilado, rounded, rounded-t e rounded-md saem com raio 0', async () => {
    const saida = await compilarClasses(['rounded', 'rounded-t', 'rounded-md', 'rounded-4xl']);
    const raios = [...saida.matchAll(/border-[\w-]*radius:\s*([^;}]+)/g)].map(([, raio]) => raio?.trim());
    expect(raios.length).toBeGreaterThan(0);
    expect(raios.filter((raio) => raio !== '0' && raio !== 'var(--raio)')).toEqual([]);
    expect(saida).not.toMatch(/0\.25rem/);
  });
});

describe('D-402 · DESIGN.md §14 · valores dos dois temas', () => {
  it.each([
    ['--background', '#fafaf5', '#1a1814'],
    ['--card', '#ffffff', '#24211c'],
    ['--foreground', '#2b1f14', '#fafaf5'],
    ['--muted-foreground', '#6b5e4f', '#a09888'],
    ['--border', '#d4cec2', '#3a3630'],
    ['--input', '#857c6d', '#7a7264'],
    ['--primary', '#4a7c3f', '#5c9a4a'],
    ['--primary-foreground', '#ffffff', '#1a1814'],
    ['--accent', '#c4943a', '#c4943a'],
    ['--accent-foreground', '#2b1f14', '#1a1814'],
    ['--destructive', '#a83a2a', '#d4654f'],
    ['--destructive-foreground', '#ffffff', '#1a1814'],
  ])('%s vale %s no claro e %s no escuro', (nome, claro, escuro) => {
    expect(valor('claro', nome)).toBe(claro);
    expect(valor('escuro', nome)).toBe(escuro);
  });

  it('--signal e --ring seguem o --primary nos dois temas', () => {
    for (const tema of temas) {
      expect(valor(tema, '--signal')).toBe(valor(tema, '--primary'));
      expect(valor(tema, '--ring')).toBe(valor(tema, '--primary'));
    }
  });

  it('todo token do claro existe no escuro, fora os comuns aos dois temas', () => {
    const faltando = [...doTema.claro.keys()].filter((nome) => !doTema.escuro.has(nome));
    expect(faltando).toEqual(COMUNS_AOS_DOIS_TEMAS);
  });

  it('todo apelido var() do claro é redeclarado no escuro, para valer dentro de um .dark aninhado', () => {
    const apelidos = [...doTema.claro].filter(([, bruto]) => bruto.startsWith('var(')).map(([nome]) => nome);
    expect(apelidos.filter((nome) => doTema.escuro.get(nome) !== doTema.claro.get(nome))).toEqual([]);
  });
});

describe('D-851 · quatro correções de contraste (WCAG AA)', () => {
  it.each([
    ['--chart-1', '#3d6b35', '#5c9a4a'],
    ['--chart-2', '#9a6b22', '#d1a24a'],
    ['--chart-3', '#3f6e8c', '#7fb0d0'],
    ['--chart-4', '#8a4f7d', '#c48ab8'],
    ['--chart-5', '#6b5e4f', '#b8ad9a'],
  ])('DESIGN.md §2.2 · nova paleta: %s vale %s no claro e %s no escuro', (nome, claro, escuro) => {
    expect(valor('claro', nome)).toBe(claro);
    expect(valor('escuro', nome)).toBe(escuro);
  });

  it.each(temas)('texto sobre o dourado (--accent-foreground) passa de 4.5:1 no tema %s', (tema) => {
    expect(contraste(tema, '--accent-foreground', '--accent')).toBeGreaterThanOrEqual(4.5);
  });

  it.each(temas)('texto sobre o perigo (--destructive-foreground) passa de 4.5:1 no tema %s', (tema) => {
    expect(contraste(tema, '--destructive-foreground', '--destructive')).toBeGreaterThanOrEqual(4.5);
  });

  it.each(temas)('--input é separado de --border e passa de 3:1 sobre fundo e cartão no tema %s', (tema) => {
    expect(valor(tema, '--input')).not.toBe(valor(tema, '--border'));
    expect(contraste(tema, '--input', '--background')).toBeGreaterThanOrEqual(3);
    expect(contraste(tema, '--input', '--card')).toBeGreaterThanOrEqual(3);
  });

  it.each(temas)('as 5 séries de gráfico são distintas, sem o vermelho de perigo, e passam de 3:1 no tema %s', (tema) => {
    const cores = seriesDeGrafico.map((serie) => valor(tema, serie));
    expect(new Set(cores).size).toBe(seriesDeGrafico.length);
    expect(cores).not.toContain(valor(tema, '--destructive'));
    for (const serie of seriesDeGrafico) {
      expect(contraste(tema, serie, '--background')).toBeGreaterThanOrEqual(3);
      expect(contraste(tema, serie, '--card')).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(temas)('texto sobre o primário passa de 4.5:1 no tema %s', (tema) => {
    expect(contraste(tema, '--primary-foreground', '--primary')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('D-852 · tokens de status com -soft nos dois temas', () => {
  it.each([
    ['--status-ok', '#3d6b35', '#8fc47a'],
    ['--status-ok-soft', '#e6eedf', '#1f2a1b'],
    ['--status-warning', '#8a5a00', '#e3b45c'],
    ['--status-warning-soft', '#f7ecd2', '#2e2516'],
    ['--status-danger', '#a83a2a', '#e88470'],
    ['--status-danger-soft', '#f6e1dc', '#331d18'],
    ['--status-info', '#2f5d7c', '#8dbadb'],
    ['--status-info-soft', '#e1eaf0', '#1a2530'],
    ['--status-estimated', '#6b5e4f', '#b8ad9a'],
    ['--status-estimated-soft', '#f0ede6', '#24211c'],
    ['--status-offline', '#4f4a43', '#c2bab0'],
    ['--status-offline-soft', '#e6e3dd', '#2c2924'],
    ['--status-conflict', '#7a3b69', '#d9a0ca'],
    ['--status-conflict-soft', '#f2e4ee', '#2d1d29'],
  ])('DESIGN.md §2.1 · %s vale %s no claro e %s no escuro', (nome, claro, escuro) => {
    expect(valor('claro', nome)).toBe(claro);
    expect(valor('escuro', nome)).toBe(escuro);
  });

  it.each(temas.flatMap((tema) => estadosDeStatus.map((estado) => [tema, estado] as const)))(
    'no tema %s, --status-%s passa de 4.5:1 sobre o seu -soft',
    (tema, estado) => {
      expect(contraste(tema, `--status-${estado}`, `--status-${estado}-soft`)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(estadosDeStatus)('--status-%s e o -soft viram classes do Tailwind', (estado) => {
    expect(doThemeInline.get(`--color-status-${estado}`)).toBe(`var(--status-${estado})`);
    expect(doThemeInline.get(`--color-status-${estado}-soft`)).toBe(`var(--status-${estado}-soft)`);
  });

  it.each(temas)('no tema %s, conflito e offline não usam a cor de erro', (tema) => {
    expect(valor(tema, '--status-conflict')).not.toBe(valor(tema, '--status-danger'));
    expect(valor(tema, '--status-offline')).not.toBe(valor(tema, '--status-danger'));
  });

  it.each(temas)('no tema %s, sincronizando usa a cor de informativo', (tema) => {
    expect(valor(tema, '--status-syncing')).toBe(valor(tema, '--status-info'));
  });
});

describe('D-853 · Newsreader 600 nos títulos e Inter no resto', () => {
  it('--font-display é Newsreader e --font-body é Inter, com os fallbacks do DESIGN.md', () => {
    expect(doThemeInline.get('--font-display')).toBe("'Newsreader', Georgia, serif");
    expect(doThemeInline.get('--font-body')).toBe("'Inter', Arial, sans-serif");
  });

  it('a fonte padrão do Tailwind (font-sans) é a Inter', () => {
    expect(doThemeInline.get('--font-sans')).toBe('var(--font-body)');
  });

  it('h1 e h2 saem em Newsreader 600 e o corpo em Inter', () => {
    expect(css).toMatch(/h1,\s*h2 \{\s*font-family: var\(--font-display\);\s*font-weight: 600;/);
    expect(css).toMatch(/body \{[^}]*font-family: var\(--font-body\);/);
  });

  it('o Storybook carrega Inter e Newsreader 600', () => {
    const cabecalho = lerTexto('packages/ui/.storybook/preview-head.html');
    expect(cabecalho).toContain('family=Inter:wght@400;500;600;700');
    expect(cabecalho).toContain('family=Newsreader:opsz,wght@6..72,600');
  });
});

const PASTAS_SEM_COR_FIXA = ['packages', 'apps/central'];
const EXTENSOES_COM_ESTILO = /\.(tsx?|css|html)$/;
const COR_FIXA = [
  /#[0-9a-fA-F]{3,8}\b/,
  /\b(rgba?|hsla?|oklch|oklab|lab|lch)\(/,
  /-\[#/,
  /\b(text|bg|border|ring|fill|stroke|from|via|to|outline|decoration|shadow|divide|accent|caret)-(red|green|blue|gray|amber|orange|yellow|slate|zinc|neutral|stone|lime|emerald|teal|cyan|sky|indigo|violet|purple|fuchsia|pink|rose|black|white)\b/,
  /rounded-\[(?!3px\])/,
];

const listarArquivos = (pasta: string): string[] =>
  readdirSync(pasta).flatMap((nome) => {
    if (nome === 'node_modules' || nome === 'dist') return [];
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? listarArquivos(caminho) : [caminho];
  });

describe('AGENTS.md · ENG-054 · nenhuma cor fixa fora do arquivo de tema', () => {
  const arquivos = PASTAS_SEM_COR_FIXA.flatMap((pasta) => listarArquivos(join(raiz, pasta)))
    .map((caminho) => relative(raiz, caminho))
    .filter((caminho) => EXTENSOES_COM_ESTILO.test(caminho) && caminho !== ARQUIVO_DE_TEMA);

  it('há arquivos de tela e de Storybook para conferir', () => {
    expect(arquivos.some((arquivo) => arquivo.endsWith('.stories.tsx'))).toBe(true);
  });

  it('nenhum arquivo da Central fora do tema tem hex, rgb(), cor crua do Tailwind ou raio arbitrário', () => {
    const comCorFixa = arquivos.filter((arquivo) => COR_FIXA.some((padrao) => padrao.test(lerTexto(arquivo))));
    expect(comCorFixa).toEqual([]);
  });

  it('o detector acusa hex, rgb(), cor crua e raio arbitrário, e aceita o selo de 3 px', () => {
    const acusa = (texto: string) => COR_FIXA.some((padrao) => padrao.test(texto));
    expect(acusa('className="bg-[#4a7c3f]"')).toBe(true);
    expect(acusa("color: '#2b1f14'")).toBe(true);
    expect(acusa('color: rgb(0, 0, 0)')).toBe(true);
    expect(acusa('className="text-green-500"')).toBe(true);
    expect(acusa('className="rounded-[8px]"')).toBe(true);
    expect(acusa('className="rounded-[3px] bg-status-ok-soft text-status-ok"')).toBe(false);
  });
});

const historias = listarArquivos(join(raiz, 'packages/ui/src'))
  .filter((caminho) => caminho.endsWith('.stories.tsx'))
  .map((caminho) => relative(raiz, caminho));

describe('ENG-058 · ENG-053 · Storybook do @central/ui com tema claro e escuro e axe', () => {
  const preview = lerTexto('packages/ui/.storybook/preview.ts');

  it('o axe reprova a história com qualquer violação (a11y.test = error)', () => {
    expect(preview).toMatch(/a11y: \{ test: 'error' \}/);
    expect(lerTexto('packages/ui/.storybook/main.ts')).toContain("'@storybook/addon-a11y'");
  });

  it('D-402 · D-856 · a barra do Storybook alterna claro e escuro, e o claro é o padrão', () => {
    expect(preview).toContain("{ value: 'claro', title: 'Claro', icon: 'sun' }");
    expect(preview).toContain("{ value: 'escuro', title: 'Escuro', icon: 'moon' }");
    expect(preview).toContain("initialGlobals: { tema: 'claro' }");
    expect(lerTexto('packages/ui/.storybook/comTema.tsx')).toContain("contexto.globals['tema'] === 'escuro' ? 'dark' : undefined");
  });

  it('existem histórias no catálogo', () => {
    expect(historias.length).toBeGreaterThan(0);
  });

  it.each(historias)('%s tem a variante Claro e a Escuro, para o axe rodar nos dois temas', (arquivo) => {
    const texto = lerTexto(arquivo);
    expect(texto).toContain("export const Claro: Historia = { globals: { tema: 'claro' } };");
    expect(texto).toContain("export const Escuro: Historia = { globals: { tema: 'escuro' } };");
  });

  it('o CI roda as histórias com axe no navegador (pnpm ui:storybook:testar)', () => {
    expect(lerTexto('.github/workflows/ci.yml')).toContain('run: pnpm ui:storybook:testar');
    expect(existsSync(join(raiz, 'packages/ui/vitest.config.ts'))).toBe(true);
  });
});

describe('ENG-205 · ENG-206 · Storybook com versão exata e única', () => {
  it('todos os pacotes do Storybook estão na mesma versão exata', () => {
    const pacote = JSON.parse(lerTexto('packages/ui/package.json')) as { devDependencies: Record<string, string> };
    const versoes = Object.entries(pacote.devDependencies)
      .filter(([nome]) => nome === 'storybook' || nome.startsWith('@storybook/'))
      .map(([, versao]) => versao);
    expect(versoes.length).toBeGreaterThanOrEqual(4);
    expect(new Set(versoes)).toEqual(new Set(['10.6.7']));
  });
});

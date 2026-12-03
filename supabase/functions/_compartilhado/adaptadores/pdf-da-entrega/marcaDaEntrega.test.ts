import assert from 'node:assert/strict';
import { TOKENS_DA_ENTREGA } from './coresDaEntrega.ts';
import { ALTURA_DO_LOGO, FORMAS_DO_LOGO, LARGURA_DO_LOGO } from './logoDaMaxima.ts';

const LOGO_ORIGINAL = new URL('../../../../../src/assets/logo.svg', import.meta.url);
const TEMA = new URL('../../../../../packages/ui/src/tema.css', import.meta.url);

const COR_DA_CLASSE: Readonly<Record<string, string>> = {
  st0: '--accent',
  st1: '--foreground',
  st2: '--primary',
  st3: '--foreground',
};

function atributos(marca: string): Record<string, string> {
  return Object.fromEntries(
    [...marca.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, nome = '', valor = '']) => [nome, valor]),
  );
}

function caminhoDaForma(tipo: string, forma: Record<string, string>): string {
  if (tipo === 'path') return forma['d'] ?? '';
  if (tipo === 'polygon') {
    const numeros = (forma['points'] ?? '').trim().split(/\s+/);
    const pontos = numeros.flatMap((numero, indice) =>
      indice % 2 === 0 ? [`${numero},${numeros[indice + 1] ?? ''}`] : [],
    );
    return `M${pontos.join(' L')}Z`;
  }
  const [x, y, largura, altura] = ['x', 'y', 'width', 'height'].map((nome) => Number(forma[nome]));
  return `M${String(x)},${String(y)} H${String(Number(((x ?? 0) + (largura ?? 0)).toFixed(1)))} V${String(Number(((y ?? 0) + (altura ?? 0)).toFixed(1)))} H${String(x)}Z`;
}

Deno.test('D-859 · o logo da capa é o desenho original de src/assets/logo.svg, com as cores dos tokens', async () => {
  const svg = await Deno.readTextFile(LOGO_ORIGINAL);
  const formas = [...svg.matchAll(/<(rect|path|polygon)\b([^>]*)>/g)].map(([, tipo = '', marca = '']) => {
    const forma = atributos(marca);
    return { token: COR_DA_CLASSE[forma['class'] ?? ''], caminho: caminhoDaForma(tipo, forma) };
  });

  assert.equal(
    atributos(/<svg\b([^>]*)>/.exec(svg)?.[1] ?? '')['viewBox'],
    `0 0 ${String(LARGURA_DO_LOGO)} ${String(ALTURA_DO_LOGO)}`,
  );
  assert.deepEqual(FORMAS_DO_LOGO, formas);
});

Deno.test('ENG-002 · as cores do PDF são as do tema claro do design system', async () => {
  const tema = await Deno.readTextFile(TEMA);
  const primeiraDefinicao = (token: string) =>
    new RegExp(`${token}:\\s*(#[0-9a-f]{6})`, 'i').exec(tema)?.[1]?.toLowerCase();

  for (const [token, cor] of Object.entries(TOKENS_DA_ENTREGA)) {
    assert.equal(cor, primeiraDefinicao(token), token);
  }
});

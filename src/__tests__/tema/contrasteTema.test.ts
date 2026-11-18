import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Contraste WCAG dos tokens REAIS de src/index.css (sem hex duplicado aqui).
 * Lê as custom properties de `:root` (claro) e `.dark` (escuro), resolve `var(--x)`
 * e calcula a razão de contraste WCAG 2.x. Mínimo AA: 4.5:1 (texto normal).
 */

const css = readFileSync(resolve(__dirname, '../../index.css'), 'utf8');

function lerBloco(seletor: string): Record<string, string> {
  const inicio = css.search(new RegExp(`^${seletor.replace('.', '\\.')}\\s*\\{`, 'm'));
  if (inicio < 0) throw new Error(`Bloco ${seletor} não encontrado em index.css`);
  const fim = css.indexOf('\n}', inicio);
  const corpo = css.slice(css.indexOf('{', inicio) + 1, fim);
  const tokens: Record<string, string> = {};
  for (const m of corpo.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
  return tokens;
}

function resolver(tokens: Record<string, string>, nome: string): string {
  let valor = tokens[nome];
  for (let i = 0; i < 5 && valor?.startsWith('var('); i++) {
    valor = tokens[valor.match(/var\(--([\w-]+)\)/)![1]];
  }
  if (!valor || !/^#[0-9a-f]{6}$/i.test(valor)) {
    throw new Error(`Token --${nome} não resolve para hex de 6 dígitos (${valor})`);
  }
  return valor;
}

function luminancia(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [la, lb] = [luminancia(a), luminancia(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const AA = 4.5;

// [texto, fundo]
const PARES: Array<[string, string]> = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'muted'],
  ['accent-foreground', 'accent'],
  ['destructive-foreground', 'destructive'],
  ['signal-foreground', 'signal'],
  ['sidebar-foreground', 'sidebar'],
  ['sidebar-primary-foreground', 'sidebar-primary'],
  ['sidebar-accent-foreground', 'sidebar-accent'],
  // texto colorido sobre a superfície
  ['primary', 'background'],
  ['destructive', 'background'],
];

/**
 * Pares que HOJE não atingem AA nos tokens reais (achado do teste, não ajustado
 * aqui por ser decisão de design). Em vez de `it.fails` (que também "passaria" se
 * o `resolver()` lançasse por token inexistente), o par é verificado por asserção
 * positiva do valor atual: se o token sumir, o teste FALHA de verdade; se o contraste
 * chegar a AA, o teste falha avisando para remover a exceção.
 * Valor: [piso, teto) do contraste atual esperado.
 */
const ABAIXO_DE_AA: Record<string, Record<string, [number, number]>> = {
  // accent-foreground (#fff) sobre accent (dourado): ~2.75:1
  claro: { 'accent-foreground sobre accent': [2.5, AA] },
  // destructive-foreground sobre destructive (vermelho claro do dark): ~3.47:1
  escuro: { 'destructive-foreground sobre destructive': [3, AA] },
};

for (const [nome, seletor] of [['claro', ':root'], ['escuro', '.dark']] as const) {
  describe(`Contraste WCAG AA dos tokens - tema ${nome}`, () => {
    const tokens = lerBloco(seletor);
    const conhecidos = ABAIXO_DE_AA[nome];

    it('todos os tokens dos pares resolvem para hex de 6 dígitos', () => {
      for (const [fg, bg] of PARES) {
        expect(() => resolver(tokens, fg), `--${fg}`).not.toThrow();
        expect(() => resolver(tokens, bg), `--${bg}`).not.toThrow();
      }
    });

    it('as exceções documentadas apontam para pares que existem em PARES', () => {
      const chaves = PARES.map(([fg, bg]) => `${fg} sobre ${bg}`);
      for (const chave of Object.keys(conhecidos)) expect(chaves).toContain(chave);
    });

    for (const [fg, bg] of PARES) {
      const chave = `${fg} sobre ${bg}`;
      const faixa = conhecidos[chave];
      if (faixa) {
        it(`${chave} segue abaixo de ${AA}:1 (exceção conhecida; remover ao corrigir o token)`, () => {
          const razao = contraste(resolver(tokens, fg), resolver(tokens, bg));
          expect(razao).toBeGreaterThanOrEqual(faixa[0]);
          expect(razao).toBeLessThan(faixa[1]);
        });
      } else {
        it(`${chave} >= ${AA}:1`, () => {
          expect(contraste(resolver(tokens, fg), resolver(tokens, bg))).toBeGreaterThanOrEqual(AA);
        });
      }
    }
  });
}

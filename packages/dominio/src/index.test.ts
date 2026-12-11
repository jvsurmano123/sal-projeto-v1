import { describe, expect, it } from 'vitest';
import * as dominio from '.';

declare global {
  interface ImportMeta {
    glob<T>(padrao: string | readonly string[], opcoes: { readonly eager: true }): Record<string, T>;
  }
}

type Modulo = Readonly<Record<string, unknown>>;

const MODULOS_DAS_PASTAS = import.meta.glob<Modulo>(['./*/index.ts', '!./testes/index.ts'], { eager: true });

const raiz: Modulo = dominio;

function exportacoesPerdidas(pastas: Readonly<Record<string, Modulo>>, publico: Modulo): string[] {
  return Object.entries(pastas).flatMap(([caminho, modulo]) =>
    Object.keys(modulo)
      .filter((nome) => !Object.hasOwn(publico, nome) || publico[nome] !== modulo[nome])
      .map((nome) => `${caminho}: ${nome}`),
  );
}

describe('ADR 0010 · ENG-037 · API pública do domínio compartilhado', () => {
  it('acha as pastas do domínio com index.ts, sem a dos dublês de teste', () => {
    const pastas = Object.keys(MODULOS_DAS_PASTAS);
    expect(pastas).toEqual(
      expect.arrayContaining(['./acesso/index.ts', './autorizacao/index.ts', './gestao/index.ts']),
    );
    expect(pastas).not.toContain('./testes/index.ts');
  });

  it('toda exportação do index.ts de cada pasta sai no index.ts do domínio, com o mesmo valor', () => {
    const perdidas = exportacoesPerdidas(MODULOS_DAS_PASTAS, raiz);
    expect(perdidas, perdidas.join('\n')).toEqual([]);
  });

  it('pega a exportação que some na raiz e a que sai com outro valor, como no nome repetido entre pastas', () => {
    const valor = (): number => 1;
    const pastas = { './a/index.ts': { ficou: valor, sumiu: valor, trocou: valor } };
    const publico = { ficou: valor, trocou: (): number => 2 };
    expect(exportacoesPerdidas(pastas, publico)).toEqual(['./a/index.ts: sumiu', './a/index.ts: trocou']);
  });

  it('marcar não sai no index.ts: só as construtoras do domínio marcam um valor', () => {
    expect(Object.keys(dominio)).not.toContain('marcar');
  });
});

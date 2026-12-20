import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DIR = resolve(__dirname, '../../supabase/migrations');
const README = resolve(DIR, 'README.md');

/** Arquivos .sql dentro do bloco de código da seção "Lista de arquivos". */
function arquivosListados(): string[] {
  const texto = readFileSync(README, 'utf8');
  const secao = texto.split(/^## Lista de arquivos/m)[1] ?? '';
  const bloco = /```[^\n]*\n([\s\S]*?)```/.exec(secao)?.[1] ?? '';
  return bloco
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.endsWith('.sql'));
}

describe('supabase/migrations/README.md', () => {
  it('existe e tem a lista de arquivos', () => {
    expect(existsSync(README)).toBe(true);
    expect(arquivosListados().length).toBeGreaterThan(0);
  });

  it('cada migration listada existe em disco', () => {
    const ausentes = arquivosListados().filter((f) => !existsSync(resolve(DIR, f)));
    expect(ausentes).toEqual([]);
  });

  it('não tem marcador de conflito do git', () => {
    const marcadores = readFileSync(README, 'utf8')
      .split('\n')
      .filter((l) => /^(<{7}|={7}|>{7})( |$)/.test(l));
    expect(marcadores).toEqual([]);
  });

  it('lista as migrations na ordem em que são aplicadas', () => {
    const lista = arquivosListados();
    expect(lista).toEqual([...lista].sort());
  });
});

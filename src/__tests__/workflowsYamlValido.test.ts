import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';

const raiz = resolve(__dirname, '../..');

function arquivosYaml(pasta: string): string[] {
  return readdirSync(join(raiz, pasta), { withFileTypes: true, recursive: true })
    .filter((item) => item.isFile() && /\.ya?ml$/.test(item.name))
    .map((item) => join(item.parentPath, item.name));
}

const arquivos = [...arquivosYaml('.github/workflows'), ...arquivosYaml('.github/actions')];

describe('workflows e actions do repositório são YAML válido para o GitHub', () => {
  it('há workflows para conferir', () => {
    expect(arquivos.length).toBeGreaterThan(0);
  });

  it.each(arquivos.map((arquivo) => [arquivo.slice(raiz.length + 1), arquivo]))('%s', (_nome, arquivo) => {
    const lido = load(readFileSync(arquivo, 'utf8'));
    expect(lido).toBeTypeOf('object');
    expect(lido).not.toBeNull();
  });

  it('o parse pega o ": " num escalar sem aspas que derrubou o criar-primeira-diretoria', () => {
    expect(() => load('passo:\n  run: echo "::notice::Uso único: depois"\n')).toThrow();
    expect(() => load('passo:\n  run: |\n    echo "::notice::Uso único: depois"\n')).not.toThrow();
  });
});

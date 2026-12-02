import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const pastaDasMigrations = join(resolve(__dirname, '../..'), 'supabase/migrations');

function versoesRepetidas(arquivos: ReadonlyArray<string>): string[] {
  const versoes = arquivos.filter((arquivo) => arquivo.endsWith('.sql')).map((arquivo) => arquivo.split('_')[0] ?? '');
  return [...new Set(versoes.filter((versao, indice) => versoes.indexOf(versao) !== indice))];
}

describe('ENG-070 · D-731 · a versão da migration é a chave do histórico do Supabase e não se repete', () => {
  it('nenhuma migration em supabase/migrations repete a versão (prefixo antes do "_")', () => {
    expect(versoesRepetidas(readdirSync(pastaDasMigrations))).toEqual([]);
  });

  it('a checagem acusa duas migrations com a mesma versão', () => {
    expect(
      versoesRepetidas(['20261202160000_central_a.sql', '20261202160000_central_b.sql', '0001_x.sql', 'README.md']),
    ).toEqual(['20261202160000']);
  });
});

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PASTA_DE_COMPONENTES = resolve(__dirname, '../../packages/ui/src/componentes');

const componentes = readdirSync(PASTA_DE_COMPONENTES).filter(
  (nome) => /^[A-Z]\w*\.tsx$/.test(nome) && !nome.endsWith('.stories.tsx'),
);

const caminhoNoPaper = (texto: string) => /^export const noPaper = '([^']+)' as const;$/m.exec(texto)?.[1];

describe('ENG-166 · todo componente do @central/ui cita o nó do Paper e o catálogo usa o mesmo caminho', () => {
  it('há componentes para conferir', () => {
    expect(componentes.length).toBeGreaterThan(0);
  });

  it.each(componentes)('%s exporta noPaper e a história tem o mesmo title', (nome) => {
    const caminho = caminhoNoPaper(readFileSync(join(PASTA_DE_COMPONENTES, nome), 'utf8'));
    expect(caminho).toBeDefined();

    const historia = join(PASTA_DE_COMPONENTES, nome.replace(/\.tsx$/, '.stories.tsx'));
    expect(existsSync(historia)).toBe(true);
    expect(readFileSync(historia, 'utf8')).toContain(`  title: '${caminho ?? ''}',`);
  });

  it('o detector lê o caminho do Paper do metadado', () => {
    expect(caminhoNoPaper("export const noPaper = '06 · Componentes · Base/Botões' as const;")).toBe(
      '06 · Componentes · Base/Botões',
    );
    expect(caminhoNoPaper("export const prancheta = 'T-220' as const;")).toBeUndefined();
  });
});

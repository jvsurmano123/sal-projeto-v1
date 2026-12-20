import { describe, expect, it } from 'vitest';
import {
  compararComBaseline,
  contarErrosPorArquivoERegra,
  lerResultadoDoEslint,
} from '../../scripts/verificar-baseline-lint-legado.mjs';

describe('SAA-21 · baseline do lint legado', () => {
  it('conta só erros (severidade 2) por arquivo e regra, ignorando avisos', () => {
    const resultados = [
      {
        filePath: '/repo/src/a.ts',
        messages: [
          { severity: 2, ruleId: '@typescript-eslint/no-explicit-any' },
          { severity: 2, ruleId: '@typescript-eslint/no-explicit-any' },
          { severity: 1, ruleId: 'react-hooks/exhaustive-deps' },
        ],
      },
    ];
    expect(contarErrosPorArquivoERegra(resultados, '/repo')).toEqual({
      'src/a.ts|@typescript-eslint/no-explicit-any': 2,
    });
  });

  it('passa igual ou abaixo do baseline e falha quando surge erro novo', () => {
    const baseline = { 'src/a.ts|regra': 2 };
    expect(compararComBaseline({ 'src/a.ts|regra': 2 }, baseline, 2).ok).toBe(true);
    expect(compararComBaseline({ 'src/a.ts|regra': 1 }, baseline, 2).ok).toBe(true);
    const novo = compararComBaseline({ 'src/a.ts|regra': 2, 'src/b.ts|regra': 1 }, baseline, 3);
    expect(novo.ok).toBe(false);
    expect(novo.regressoes).toEqual([{ chave: 'src/b.ts|regra', esperado: 0, atual: 1 }]);
    expect(compararComBaseline({ 'src/a.ts|regra': 3 }, baseline, 3).ok).toBe(false);
    expect(compararComBaseline({ 'src/a.ts|regra': 2 }, baseline, 1).ok).toBe(false);
  });

  it('recusa saída do ESLint que não seja uma lista JSON', () => {
    expect(() => lerResultadoDoEslint('{"erro":true}')).toThrow('lista JSON');
  });
});

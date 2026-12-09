import { describe, expect, it } from 'vitest';
import { CONSUMIDORES_DA_TELA_600, CONSUMIDORES_DOS_PADROES, PADROES_DA_TELA_600 } from './consumidoresDosPadroes.ts';

describe('D-963 · padrão sem módulo leitor não aparece na lista como se tivesse efeito', () => {
  it('os seis padrões sem leitor ficam fora da T-600', () => {
    const naTela = new Set<string>(PADROES_DA_TELA_600);
    for (const chave of Object.keys(CONSUMIDORES_DOS_PADROES)) {
      expect(naTela.has(chave)).toBe(false);
    }
  });

  it('só as recomendações ainda não têm consumidor definido', () => {
    const semConsumidor = Object.entries(CONSUMIDORES_DOS_PADROES)
      .filter(([, padrao]) => padrao.consumidor === null)
      .map(([chave]) => chave);
    expect(semConsumidor).toEqual(['recomendacoes']);
  });

  it('cada padrão da T-600 tem consumidor declarado', () => {
    expect(Object.keys(CONSUMIDORES_DA_TELA_600).sort()).toEqual([...PADROES_DA_TELA_600].sort());
    for (const consumidor of Object.values(CONSUMIDORES_DA_TELA_600)) {
      expect(consumidor.length).toBeGreaterThan(0);
    }
  });
});

import { paraInstante } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { criarConfiancaNoAparelho, PREFIXO_DA_CONFIANCA_NO_APARELHO } from './confiancaNoAparelho';

function criarGuarda(inicial: Record<string, string> = {}) {
  const itens = new Map(Object.entries(inicial));
  return {
    getItem: (chave: string) => itens.get(chave) ?? null,
    setItem: (chave: string, valor: string) => {
      itens.set(chave, valor);
    },
  };
}

describe('D-740 · T-004 · confiar neste aparelho por 30 dias fica guardado no aparelho, por pessoa', () => {
  it('guarda e lê até quando o aparelho é de confiança para cada pessoa', () => {
    const confianca = criarConfiancaNoAparelho(criarGuarda());
    const ate = paraInstante(Date.parse('2027-01-01T15:00:00Z'));

    confianca.confiarAte('consultora-a', ate);

    expect(confianca.lerConfiarAte('consultora-a')).toBe(ate);
    expect(confianca.lerConfiarAte('consultor-b')).toBeUndefined();
  });

  it.each(['abc', '1.5', '99999999999999999999', '999999999999999'])(
    'valor estragado "%s" não vale como confiança',
    (guardado) => {
      const confianca = criarConfiancaNoAparelho(criarGuarda({ [`${PREFIXO_DA_CONFIANCA_NO_APARELHO}x`]: guardado }));

      expect(confianca.lerConfiarAte('x')).toBeUndefined();
    },
  );
});

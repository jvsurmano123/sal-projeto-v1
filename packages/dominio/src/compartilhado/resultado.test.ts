import { describe, expect, it } from 'vitest';
import { falha, sucesso, type Resultado } from './resultado.ts';

type ErroDeExemplo = { readonly codigo: 'valor_negativo'; readonly informado: number };

function validarPositivo(informado: number): Resultado<number, ErroDeExemplo> {
  if (informado < 0) {
    return falha({ codigo: 'valor_negativo', informado });
  }
  return sucesso(informado);
}

describe('ENG-024 · Resultado: erro de regra é valor, não exceção', () => {
  it('sucesso carrega o valor com ok verdadeiro', () => {
    expect(sucesso(9)).toEqual({ ok: true, valor: 9 });
  });

  it('falha carrega o erro com código em snake_case e ok falso', () => {
    expect(falha({ codigo: 'valor_negativo', informado: -1 })).toEqual({
      ok: false,
      erro: { codigo: 'valor_negativo', informado: -1 },
    });
  });

  it('a regra devolve a falha em vez de lançar exceção', () => {
    expect(() => validarPositivo(-3)).not.toThrow();
    expect(validarPositivo(-3)).toEqual({ ok: false, erro: { codigo: 'valor_negativo', informado: -3 } });
  });

  it('o chamador só lê o valor depois de conferir ok', () => {
    const resultado = validarPositivo(4);

    const lido = resultado.ok ? resultado.valor : resultado.erro.codigo;

    expect(lido).toBe(4);
  });
});

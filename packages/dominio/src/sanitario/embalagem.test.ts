import { describe, expect, it } from 'vitest';
import { quantidadeDaDose, quantidadeEmEmbalagens } from './embalagem.ts';

describe('embalagem da dose sanitária (D-133)', () => {
  it('a dose total é a dose por cabeça vezes as cabeças', () => {
    expect(quantidadeDaDose({ dose: 2.5, cabecas: 120 })).toBe(300);
  });

  it('300 ml com embalagem de 100 ml são 3 embalagens', () => {
    expect(quantidadeEmEmbalagens({ dose: 2.5, cabecas: 120, embalagem: 100 })).toBe(3);
  });

  it('sobra de dose arredonda para a embalagem inteira seguinte', () => {
    expect(quantidadeEmEmbalagens({ dose: 0.5, cabecas: 10, embalagem: 100 })).toBe(1);
  });

  it('dose total que enche a embalagem exata não arredonda para cima', () => {
    expect(quantidadeEmEmbalagens({ dose: 2, cabecas: 50, embalagem: 100 })).toBe(1);
  });

  it('sem embalagem cadastrada não há como contar embalagens', () => {
    expect(quantidadeEmEmbalagens({ dose: 2, cabecas: 10, embalagem: null })).toBeNull();
    expect(quantidadeEmEmbalagens({ dose: 2, cabecas: 10, embalagem: 0 })).toBeNull();
    expect(quantidadeEmEmbalagens({ dose: 2, cabecas: 10 })).toBeNull();
  });

  it('sem cabeças a dose total é zero e o número de embalagens é zero', () => {
    expect(quantidadeDaDose({ dose: 2, cabecas: 0 })).toBe(0);
    expect(quantidadeEmEmbalagens({ dose: 2, cabecas: 0, embalagem: 100 })).toBe(0);
  });
});

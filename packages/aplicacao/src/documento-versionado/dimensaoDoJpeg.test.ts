import { describe, expect, it } from 'vitest';
import { dimensaoDoJpeg } from './dimensaoDoJpeg.ts';
import { jpegDeTeste } from './testes/relatorioMontadoDeTeste.ts';

describe('SAA-267 · dimensão real do JPEG', () => {
  it('lê a largura e a altura do quadro', () => {
    expect(dimensaoDoJpeg(jpegDeTeste(1200, 900))).toEqual({ largura: 1200, altura: 900 });
  });

  it('pula os trechos que vêm antes do quadro', () => {
    const [...inteiro] = jpegDeTeste(1000, 700);
    const comTrecho = new Uint8Array([...inteiro.slice(0, 2), 0xff, 0xe0, 0, 4, 1, 2, ...inteiro.slice(2)]);
    expect(dimensaoDoJpeg(comTrecho)).toEqual({ largura: 1000, altura: 700 });
  });

  it.each([
    ['vazio', new Uint8Array()],
    ['PNG', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0xd9])],
    ['cortado no meio', jpegDeTeste(1200, 900).slice(0, 40)],
    ['sem quadro', new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0xff, 0xd9])],
    ['com lado zero', jpegDeTeste(0, 900)],
  ])('recusa o arquivo %s', (_nome, arquivo) => {
    expect(dimensaoDoJpeg(arquivo)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { medidasNoLado, reduzirAteAMeta, type Medidas } from './reducaoDaFoto.ts';

const DE_PE = { largura: 3000, altura: 4000 };

function codificador(bytesPorPixel: number) {
  const pedidas: Medidas[] = [];
  return {
    pedidas,
    codificar: (medidas: Medidas, qualidade: number) => {
      pedidas.push(medidas);
      return Promise.resolve(new Uint8Array(Math.round(medidas.largura * medidas.altura * bytesPorPixel * qualidade)));
    },
  };
}

describe('SAA-267 · a foto do relatório é reduzida no navegador', () => {
  it('foto leve sai com 1.200 px no lado maior e a proporção certa', async () => {
    const reduzida = await reduzirAteAMeta(DE_PE, codificador(0.1).codificar);
    expect(reduzida).toMatchObject({ largura: 900, altura: 1200 });
  });

  it('foto pesada perde qualidade e lado até a meta, sem descer de 1.000 px', async () => {
    const { pedidas, codificar } = codificador(1.2);
    const reduzida = await reduzirAteAMeta(DE_PE, codificar);
    expect(reduzida?.jpeg.length).toBeLessThanOrEqual(450_000);
    expect(Math.min(...pedidas.map(({ altura }) => altura))).toBeGreaterThanOrEqual(1000);
  });

  it('se nem com 1.000 px cabe no limite do servidor, não envia uma foto que seria recusada', async () => {
    const { pedidas, codificar } = codificador(3);
    expect(await reduzirAteAMeta(DE_PE, codificar)).toBeNull();
    expect(Math.min(...pedidas.map(({ altura }) => altura))).toBe(1000);
  });

  it('foto pequena sobe para o lado mínimo do relatório', async () => {
    const reduzida = await reduzirAteAMeta({ largura: 800, altura: 600 }, codificador(0.1).codificar);
    expect(reduzida).toMatchObject({ largura: 1000, altura: 750 });
    expect(medidasNoLado({ largura: 5000, altura: 1 }, 1200)).toEqual({ largura: 1200, altura: 1 });
  });
});

import { describe, expect, it } from 'vitest';
import { cabecasDeTeste, pesoMedioDeTeste } from '../testes/index.ts';
import { arrobasDePesoVivo } from './arrobas.ts';

describe('D-915 · CD-25 · arrobasDePesoVivo usa 30 kg de peso vivo por arroba', () => {
  it('CD-25 · 111 cabeças de 240 kg = 8 @/cab e 888 @ no lote', () => {
    expect(arrobasDePesoVivo(cabecasDeTeste(111), pesoMedioDeTeste(240, 'pesagem'))).toEqual({
      porCabeca: 8,
      total: 888,
      origem: 'pesagem',
    });
  });

  it('não usa os 30,42 kg da planilha: boi de 450 kg são 15 @', () => {
    expect(arrobasDePesoVivo(cabecasDeTeste(1), pesoMedioDeTeste(450, 'pesagem')).porCabeca).toBe(15);
  });

  it('lote sem cabeças tem 0 @ no total e mantém as arrobas por cabeça', () => {
    expect(arrobasDePesoVivo(cabecasDeTeste(0), pesoMedioDeTeste(240, 'pesagem'))).toEqual({
      porCabeca: 8,
      total: 0,
      origem: 'pesagem',
    });
  });
});

describe('D-043 · arrobas de peso estimado saem estimadas', () => {
  it('111 cabeças com peso estimado de 240 kg = 888 @ estimadas', () => {
    expect(arrobasDePesoVivo(cabecasDeTeste(111), pesoMedioDeTeste(240, 'estimado'))).toEqual({
      porCabeca: 8,
      total: 888,
      origem: 'estimado',
    });
  });
});

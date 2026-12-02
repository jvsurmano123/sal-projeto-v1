import { describe, expect, it, vi } from 'vitest';
import {
  criarLeitorDeNutricaoEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
} from '@central/aplicacao/testes';
import { escolherLeitoresDoNucleo, type PortasDeLeituraDoNucleo } from './composicao';

function leitoresDeTeste(): PortasDeLeituraDoNucleo {
  return {
    pastagem: criarLeitorDePastagemEmMemoria({}),
    padroes: { lerPadroesVigentes: vi.fn(), lerAjusteDaFazenda: vi.fn() },
    rebanho: criarLeitorDeRebanhoEmMemoria({}),
    nutricao: criarLeitorDeNutricaoEmMemoria({ suplementos: [], embalagens: [], formulas: [], custos: [] }),
  };
}

describe('D-910 · ADR 0010 · leitores reais do núcleo atrás de VITE_FLAG_NUCLEO', () => {
  it('com a flag desligada, nenhuma porta troca e os leitores reais nem são criados', () => {
    const criarReais = vi.fn(leitoresDeTeste);

    expect(escolherLeitoresDoNucleo('desligada', criarReais)).toEqual({});
    expect(criarReais).not.toHaveBeenCalled();
  });

  it('com a flag ligada, só as quatro portas com adaptador real testado são trocadas', () => {
    const reais = leitoresDeTeste();

    expect(escolherLeitoresDoNucleo('ligada', () => reais)).toEqual(reais);
    expect(Object.keys(escolherLeitoresDoNucleo('ligada', leitoresDeTeste)).sort()).toEqual([
      'nutricao',
      'padroes',
      'pastagem',
      'rebanho',
    ]);
  });
});

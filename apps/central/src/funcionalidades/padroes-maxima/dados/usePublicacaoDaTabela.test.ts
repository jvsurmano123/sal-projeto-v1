import { describe, expect, it } from 'vitest';
import { chaveDaPublicacao } from './usePublicacaoDaTabela.ts';

const CATEGORIA = {
  codigo: 'vaca',
  nome: 'Vaca',
  sexo: 'femea' as const,
  uaReferencia: 1,
  classeTamanhoLote: 'novilhas_vacas' as const,
  tecnica: false,
};

const CONTEUDO = { tipo: 'categorias' as const, categorias: [CATEGORIA] };

describe('D-929 · a chave do pedido acompanha o conteúdo publicado', () => {
  it('repete a mesma chave na nova tentativa do mesmo conteúdo', () => {
    expect(chaveDaPublicacao('categorias', 8, CONTEUDO)).toBe(chaveDaPublicacao('categorias', 8, CONTEUDO));
  });

  it('muda a chave quando o conteúdo corrigido muda depois da falha', () => {
    const corrigido = {
      tipo: 'categorias' as const,
      categorias: [{ ...CATEGORIA, nome: 'Vaca de cria' }],
    };
    expect(chaveDaPublicacao('categorias', 8, corrigido)).not.toBe(chaveDaPublicacao('categorias', 8, CONTEUDO));
  });
});

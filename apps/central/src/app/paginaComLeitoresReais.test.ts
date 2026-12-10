import { sucesso } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { paginaComLeitoresReais } from './composicao';
import { paginaDoClienteDeExemplo } from './composicaoDeExemplo';

describe('ADR 0010 · a página do cliente troca só as telas que já leem o banco', () => {
  it('sem leitor real, a base recebida continua; na produção a base é a página Indisponível', () => {
    expect(paginaComLeitoresReais(paginaDoClienteDeExemplo, undefined)).toBe(paginaDoClienteDeExemplo);
  });

  it('com o leitor real dos saldos, só os saldos mudam', () => {
    const saldos = () =>
      Promise.resolve(
        sucesso({
          origem: 'real' as const,
          conteudo: {
            podeVerReais: 'nao' as const,
            atualizadoHaMin: 0,
            insumos: [],
            batidas: [],
            meses: [],
            consumo: [],
          },
        }),
      );
    const pagina = paginaComLeitoresReais(paginaDoClienteDeExemplo, { estoque: { saldos } });
    expect(pagina.estoque.saldos).toBe(saldos);
    expect(pagina.estoque.projecaoDeInsumos).toBe(paginaDoClienteDeExemplo.estoque.projecaoDeInsumos);
    expect(pagina.planos).toEqual(paginaDoClienteDeExemplo.planos);
  });
});

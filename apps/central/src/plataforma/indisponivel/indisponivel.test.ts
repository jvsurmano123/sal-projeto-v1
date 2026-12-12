import { describe, expect, it } from 'vitest';
import { exemplosDoConsultorIndisponiveis, paginaDoClienteIndisponivel } from './index.ts';

describe('D-963 · D-982 · portas sem leitor real devolvem indisponível, nunca exemplo', () => {
  it('a página do cliente devolve indisponível com o motivo em vez de dado de exemplo', async () => {
    const lida = await paginaDoClienteIndisponivel.rebanho.lotes('fazenda-exemplo');

    expect(lida.ok).toBe(false);
    expect(lida.ok ? undefined : lida.erro).toEqual({
      codigo: 'indisponivel',
      motivo: 'A leitura ainda não vem do banco para esta tela.',
    });
  });

  it('as ferramentas do consultor sem leitor real devolvem indisponível com o motivo', async () => {
    const lida = await exemplosDoConsultorIndisponiveis.lerConhecimento();

    expect(lida.ok).toBe(false);
    expect(lida.ok ? undefined : lida.erro.codigo).toBe('indisponivel');
  });
});

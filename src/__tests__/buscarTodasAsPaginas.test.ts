import { describe, expect, it, vi } from 'vitest';
import { buscarTodasAsPaginas, LimiteDeLinhasError } from '@/lib/buscarTodasAsPaginas';

/** Simula o PostgREST: devolve no máximo `tamanho` linhas por requisição. */
function servidorCom(total: number, maxRows = 1000) {
  const linhas = Array.from({ length: total }, (_, i) => ({ id: i }));
  return vi.fn(async (de: number, ate: number) => ({
    data: linhas.slice(de, Math.min(ate + 1, de + maxRows)),
    error: null,
  }));
}

describe('buscarTodasAsPaginas', () => {
  it('traz as 1179 linhas (antes vinham só 1000)', async () => {
    const pagina = servidorCom(1179);
    const linhas = await buscarTodasAsPaginas<{ id: number }>(pagina);
    expect(linhas).toHaveLength(1179);
    expect(linhas.at(-1)).toEqual({ id: 1178 });
    expect(pagina).toHaveBeenCalledTimes(3);
    expect(pagina).toHaveBeenNthCalledWith(2, 1000, 1999);
    expect(pagina).toHaveBeenNthCalledWith(3, 1179, 2178);
  });

  it('com o servidor cortando em 500 por página, ainda traz as 1179 linhas', async () => {
    const pagina = servidorCom(1179, 500);
    const linhas = await buscarTodasAsPaginas<{ id: number }>(pagina);
    expect(linhas).toHaveLength(1179);
    expect(new Set(linhas.map((l) => l.id)).size).toBe(1179);
    expect(pagina).toHaveBeenNthCalledWith(2, 500, 1499);
  });

  it('só para na página vazia', async () => {
    expect(await buscarTodasAsPaginas(servidorCom(0))).toEqual([]);
    const exata = servidorCom(2000);
    expect(await buscarTodasAsPaginas(exata)).toHaveLength(2000);
    expect(exata).toHaveBeenCalledTimes(3);
  });

  it('lança o erro do Supabase em vez de devolver resultado parcial', async () => {
    let chamada = 0;
    const pagina = async () => {
      chamada++;
      return chamada === 1
        ? { data: Array.from({ length: 1000 }, (_, i) => ({ id: i })), error: null }
        : { data: null, error: { message: 'timeout' } };
    };
    await expect(buscarTodasAsPaginas(pagina)).rejects.toEqual({ message: 'timeout' });
  });

  it('respeita o teto de linhas', async () => {
    await expect(buscarTodasAsPaginas(servidorCom(5000), { maxLinhas: 2000 })).rejects.toBeInstanceOf(
      LimiteDeLinhasError,
    );
  });
});

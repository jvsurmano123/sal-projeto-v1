import assert from 'node:assert/strict';
import { LINHAS_POR_PAGINA, lerTodasAsPaginas, type PaginaDaConsulta } from './todasAsPaginas.ts';

function bancoCom(total: number, maxRows = LINHAS_POR_PAGINA) {
  const pedidos: Array<readonly [number, number]> = [];
  const pagina = (de: number, ate: number): Promise<PaginaDaConsulta<number>> => {
    pedidos.push([de, ate]);
    const fim = Math.min(ate + 1, total, de + maxRows);
    const data = Array.from({ length: Math.max(fim - de, 0) }, (_, indice) => de + indice);
    return Promise.resolve({ data, error: null, status: 200 });
  };
  return { pagina, pedidos };
}

Deno.test('lerTodasAsPaginas não perde linhas no corte de 1000 do PostgREST (D2.4.2)', async (t) => {
  await t.step('com 2500 linhas pede páginas até a vazia e devolve todas', async () => {
    const banco = bancoCom(2500);
    const lido = await lerTodasAsPaginas(banco.pagina);
    assert.ok(lido.ok);
    assert.equal(lido.valor.length, 2500);
    assert.deepEqual(banco.pedidos, [
      [0, 999],
      [1000, 1999],
      [2000, 2999],
      [2500, 3499],
    ]);
  });

  await t.step('com o servidor cortando em 500 por página, ainda traz as 1179 linhas', async () => {
    const banco = bancoCom(1179, 500);
    const lido = await lerTodasAsPaginas(banco.pagina);
    assert.ok(lido.ok);
    assert.equal(lido.valor.length, 1179);
    assert.equal(new Set(lido.valor).size, 1179);
    assert.deepEqual(banco.pedidos[1], [500, 1499]);
  });

  await t.step('com exatamente uma página cheia confere a próxima, que vem vazia', async () => {
    const banco = bancoCom(LINHAS_POR_PAGINA);
    const lido = await lerTodasAsPaginas(banco.pagina);
    assert.ok(lido.ok);
    assert.equal(lido.valor.length, LINHAS_POR_PAGINA);
    assert.equal(banco.pedidos.length, 2);
  });

  await t.step('um erro em qualquer página falha alto, sem devolver parte', async () => {
    let chamadas = 0;
    const lido = await lerTodasAsPaginas<number>(() => {
      chamadas += 1;
      if (chamadas === 2) return Promise.resolve({ data: null, error: new Error('caiu'), status: 500 });
      return Promise.resolve({ data: Array.from({ length: LINHAS_POR_PAGINA }, () => 1), error: null, status: 200 });
    });
    assert.ok(!lido.ok);
    assert.deepEqual(lido.erro, { codigo: 'falha_no_servidor' });
  });
});

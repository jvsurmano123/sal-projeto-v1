import { expect } from '@playwright/test';
import { FAZENDA_ID } from './apoio';
import { arquivosNoServidor, lerServidor } from './apoioDoDiaDeCampo';
import { TOTAL, alturasEsperadas, idsDaFila } from './passosDoDiaDeCampo';
import type { AparelhoLido } from './tiposDoLeitor';

export function conferirIgualdade(aparelho: AparelhoLido, guardadosSemSinal: AparelhoLido): void {
  const ids = idsDaFila(guardadosSemSinal);
  const servidor = lerServidor(ids);
  const itens = aparelho.itens.map(({ id, autorId, situacao, alturaCm }) =>
    [id, autorId, situacao, String(alturaCm)].join('|'),
  );
  const fotos = aparelho.fotos.map(({ id, eventoId, bytes }) => [id, eventoId, String(bytes)].join('|'));
  const arquivos = aparelho.fotos.map(({ id, eventoId }) => `${FAZENDA_ID}/${eventoId}/${id}.jpg`);

  expect(new Set(ids).size, 'cada lançamento tem um id só dele').toBe(TOTAL);
  expect(idsDaFila(aparelho), 'o aparelho termina com os ids que guardou sem sinal').toEqual(ids);
  expect(aparelho.fotos.map(({ id }) => id).sort()).toEqual(guardadosSemSinal.fotos.map(({ id }) => id).sort());
  expect(servidor.lancamentos, 'servidor e aparelho têm os mesmos lançamentos').toEqual([...itens].sort());
  expect(servidor.fotos, 'servidor e aparelho têm as mesmas fotos').toEqual([...fotos].sort());
  expect(arquivosNoServidor(ids), 'cada foto tem um arquivo guardado').toEqual([...arquivos].sort());
  expect(aparelho.fotos.map(({ eventoId }) => eventoId).sort(), 'uma foto por lançamento').toEqual(ids);
  expect(aparelho.itens.map(({ alturaCm }) => alturaCm ?? 0).sort((a, b) => a - b)).toEqual(
    [...alturasEsperadas()].sort((a, b) => a - b),
  );
}

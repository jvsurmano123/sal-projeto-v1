import assert from 'node:assert/strict';
import { sucesso } from '@central/dominio';
import type { ServidorDaGeometria } from '../_compartilhado/adaptadores/geometriaDoPastoDoServidor.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGuardarGeometriaDoPasto } from './guardarGeometriaDoPasto.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-00000000e301';
const PASTO = '0190f3a2-7c4e-7a10-9b1d-00000000e302';
const GEOMETRIA = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [-51.9, -14.2],
      [-51.8, -14.2],
      [-51.8, -14.1],
      [-51.9, -14.2],
    ],
  ],
};

function servidorQue(resultado: 'ok' | 'sem_permissao'): ServidorDaGeometria {
  return {
    guardar: () =>
      Promise.resolve(resultado === 'ok' ? sucesso(null) : { ok: false, erro: { codigo: 'sem_permissao' as const } }),
  };
}

Deno.test('T-283 · guardar-geometria-pasto', async (t) => {
  await t.step('grava o polígono e devolve o pasto', async () => {
    const funcao = definirGuardarGeometriaDoPasto(servidorQue('ok'));
    const { status, corpo } = await chamarFuncao(funcao, { fazendaId: FAZENDA, pastoId: PASTO, geometria: GEOMETRIA });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { pastoId: PASTO } });
  });

  await t.step('sem permissão vira 403', async () => {
    const funcao = definirGuardarGeometriaDoPasto(servidorQue('sem_permissao'));
    const { status } = await chamarFuncao(funcao, { fazendaId: FAZENDA, pastoId: PASTO, geometria: GEOMETRIA });
    assert.equal(status, 403);
  });
});

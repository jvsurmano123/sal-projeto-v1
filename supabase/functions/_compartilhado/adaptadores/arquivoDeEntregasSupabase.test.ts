import assert from 'node:assert/strict';
import type { EntregaNova } from '@central/aplicacao';
import { ErroInterno } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type PedidoRecebido } from '../testes/postgrestFalso.ts';
import { criarArquivoDeEntregasSupabase, resumoSha256 } from './arquivoDeEntregasSupabase.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const ENTREGA: EntregaNova = {
  id: '0190f3a2-7c4e-7a10-9b1d-00000000e001',
  fazendaId: FAZENDA,
  documentoVersaoId: '0190f3a2-7c4e-7a10-9b1d-00000000d001',
  entreguePor: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70',
  entregueEm: instanteDeTeste('2026-12-01T18:32:00Z'),
  comentario: 'Conferir a Mata 2 na visita.',
};
const CAMINHO = `${FAZENDA}/${ENTREGA.id}.pdf`;
const PDF = new TextEncoder().encode('%PDF-1.7 entrega de teste');
const SHA256_DO_PDF = '4ee887260c9e4b2a7378ea86dc8c39828f0eb9115c415ff74651a29ab5aecabe';

function rotas(entrega: () => Response) {
  return {
    [`/storage/v1/object/entrega/${CAMINHO}`]: () => Response.json({ Key: `entrega/${CAMINHO}`, Id: 'objeto' }),
    '/storage/v1/object/entrega': () => Response.json([]),
    entrega,
  };
}

async function registrar(entrega: () => Response) {
  let pedidos: ReadonlyArray<PedidoRecebido> = [];
  let erro: unknown;
  await comPostgrestFalso(rotas(entrega), async (url, recebidos) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    try {
      await criarArquivoDeEntregasSupabase(cliente).registrar(ENTREGA, PDF);
    } catch (lancado) {
      erro = lancado;
    }
    pedidos = recebidos;
  });
  return { pedidos, erro };
}

Deno.test('D-172 · D-175 · a entrega guarda o PDF no bucket privado e registra o hash na tabela entrega', async (t) => {
  await t.step('o caminho é fazenda/entrega.pdf e o hash é o SHA-256 do arquivo', async () => {
    const { pedidos, erro } = await registrar(() => new Response(null, { status: 201 }));

    assert.equal(erro, undefined);
    assert.equal(await resumoSha256(PDF), SHA256_DO_PDF);
    assert.deepEqual(
      pedidos.map(({ caminho }) => caminho),
      [`/storage/v1/object/entrega/${CAMINHO}`, 'entrega'],
    );
    assert.deepEqual(pedidos[1]?.corpo, {
      id: ENTREGA.id,
      fazenda_id: FAZENDA,
      documento_versao_id: ENTREGA.documentoVersaoId,
      arquivo_caminho: CAMINHO,
      arquivo_sha256: SHA256_DO_PDF,
      arquivo_bytes: PDF.length,
      entregue_por: ENTREGA.entreguePor,
      entregue_em: '2026-12-01T18:32:00.000Z',
      comentario_consultor: 'Conferir a Mata 2 na visita.',
    });
  });

  await t.step('se o registro falhar, o PDF guardado é apagado e a falha vira defeito', async () => {
    const { pedidos, erro } = await registrar(() => Response.json({ code: '23503', message: 'fk' }, { status: 409 }));

    assert.ok(erro instanceof ErroInterno);
    assert.deepEqual(pedidos.at(-1), {
      caminho: '/storage/v1/object/entrega',
      busca: pedidos.at(-1)?.busca,
      corpo: { prefixes: [CAMINHO] },
    });
  });
});

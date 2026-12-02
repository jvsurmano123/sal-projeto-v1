import assert from 'node:assert/strict';
import type { EntregaNova } from '@central/aplicacao';
import { ErroInterno } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import {
  AMBIENTE_DO_POSTGREST_FALSO,
  comPostgrestFalso,
  type PedidoRecebido,
  type RespostasDoPostgrest,
} from '../testes/postgrestFalso.ts';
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
const OBJETO = `/storage/v1/object/entrega/${CAMINHO}`;
const PDF = new TextEncoder().encode('%PDF-1.7 entrega de teste');
const SHA256_DO_PDF = '4ee887260c9e4b2a7378ea86dc8c39828f0eb9115c415ff74651a29ab5aecabe';
const PDF_JA_GUARDADO = new TextEncoder().encode('%PDF-1.7 primeira tentativa');

const LINHA = {
  id: ENTREGA.id,
  fazenda_id: FAZENDA,
  documento_versao_id: ENTREGA.documentoVersaoId,
  arquivo_caminho: CAMINHO,
  arquivo_sha256: SHA256_DO_PDF,
  arquivo_bytes: PDF.length,
  entregue_por: ENTREGA.entreguePor,
  entregue_em: '2026-12-01T18:32:00+00:00',
  comentario_consultor: 'Conferir a Mata 2 na visita.',
};

const ENTREGA_REGISTRADA = {
  ...ENTREGA,
  arquivo: { caminho: CAMINHO, sha256: SHA256_DO_PDF, bytes: PDF.length },
};

const objetoGuardado = () => Response.json({ Key: `entrega/${CAMINHO}`, Id: 'objeto' });
const objetoJaExiste = () =>
  Response.json({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }, { status: 400 });
const registroGravado = (linha: object) => () => Response.json(linha);
const removido = () => Response.json([]);

function emSequencia(...respostas: ReadonlyArray<() => Response>) {
  let chamada = 0;
  return () => {
    const responder = respostas[Math.min(chamada, respostas.length - 1)] ?? removido;
    chamada += 1;
    return responder();
  };
}

async function registrar(rotas: RespostasDoPostgrest) {
  let pedidos: ReadonlyArray<PedidoRecebido> = [];
  let erro: unknown;
  let registrada: unknown;
  await comPostgrestFalso(rotas, async (url, recebidos) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    try {
      registrada = await criarArquivoDeEntregasSupabase(cliente).registrar(ENTREGA, PDF);
    } catch (lancado) {
      erro = lancado;
    }
    pedidos = recebidos;
  });
  return { pedidos, erro, registrada };
}

Deno.test('D-172 · D-216 · a entrega guarda o PDF no bucket privado e registra pela função com o autor', async (t) => {
  await t.step('caminho fazenda/entrega.pdf, SHA-256 do arquivo e autor na chamada da função', async () => {
    const { pedidos, erro, registrada } = await registrar({
      [OBJETO]: objetoGuardado,
      'rpc/registrar_entrega': registroGravado(LINHA),
    });

    assert.equal(erro, undefined);
    assert.equal(await resumoSha256(PDF), SHA256_DO_PDF);
    assert.deepEqual(registrada, ENTREGA_REGISTRADA);
    assert.deepEqual(
      pedidos.map(({ caminho }) => caminho),
      [OBJETO, 'rpc/registrar_entrega'],
    );
    assert.deepEqual(pedidos[1]?.corpo, {
      p_id: ENTREGA.id,
      p_fazenda_id: FAZENDA,
      p_documento_versao_id: ENTREGA.documentoVersaoId,
      p_arquivo_caminho: CAMINHO,
      p_arquivo_sha256: SHA256_DO_PDF,
      p_arquivo_bytes: PDF.length,
      p_autor_id: ENTREGA.entreguePor,
      p_entregue_em: '2026-12-01T18:32:00.000Z',
      p_comentario: 'Conferir a Mata 2 na visita.',
    });
  });

  await t.step('se o registro falhar, o PDF enviado agora é apagado e a falha vira defeito', async () => {
    const { pedidos, erro } = await registrar({
      [OBJETO]: objetoGuardado,
      'rpc/registrar_entrega': () => Response.json({ code: '23503', message: 'fk' }, { status: 409 }),
      '/storage/v1/object/entrega': removido,
    });

    assert.ok(erro instanceof ErroInterno);
    assert.equal(pedidos.at(-1)?.caminho, '/storage/v1/object/entrega');
    assert.deepEqual(pedidos.at(-1)?.corpo, { prefixes: [CAMINHO] });
  });
});

Deno.test('ENG-090 · pedido repetido com o PDF já guardado registra com o arquivo que ficou no bucket', async (t) => {
  await t.step('usa o hash e o tamanho do PDF já guardado, sem apagar nada', async () => {
    const { pedidos, erro } = await registrar({
      [OBJETO]: emSequencia(objetoJaExiste, () => new Response(PDF_JA_GUARDADO)),
      'rpc/registrar_entrega': registroGravado(LINHA),
    });

    assert.equal(erro, undefined);
    const chamada = pedidos.find(({ caminho }) => caminho === 'rpc/registrar_entrega');
    assert.deepEqual(chamada?.corpo, {
      ...(typeof chamada?.corpo === 'object' ? chamada.corpo : {}),
      p_arquivo_sha256: await resumoSha256(PDF_JA_GUARDADO),
      p_arquivo_bytes: PDF_JA_GUARDADO.length,
    });
    assert.equal(
      pedidos.some(({ caminho }) => caminho === '/storage/v1/object/entrega'),
      false,
    );
  });
});

Deno.test('ENG-090 · buscar devolve a entrega já registrada com a chave, ou nada', async () => {
  let achada: unknown;
  let ausente: unknown = 'nao-lido';
  await comPostgrestFalso({ entrega: () => Response.json([LINHA]) }, async (url) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    achada = await criarArquivoDeEntregasSupabase(cliente).buscar({ fazendaId: FAZENDA, id: ENTREGA.id });
  });
  await comPostgrestFalso({ entrega: () => Response.json([]) }, async (url) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    ausente = await criarArquivoDeEntregasSupabase(cliente).buscar({ fazendaId: FAZENDA, id: ENTREGA.id });
  });

  assert.deepEqual(achada, ENTREGA_REGISTRADA);
  assert.equal(ausente, undefined);
});

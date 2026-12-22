import assert from 'node:assert/strict';
import type { EntregaDoRelatorioMontado } from '@central/aplicacao';
import { instanteDeTeste } from '@central/dominio/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import {
  CONSULTORA,
  FAZENDA_DO_RELATORIO,
  fontesNoBanco,
  fotoNoBanco,
  fotoNumero,
  jpegDeTeste,
  VISITA_DO_RELATORIO,
} from '../testes/relatorioMontadoDeTeste.ts';
import { resumoSha256 } from './arquivoDeEntregasSupabase.ts';
import { criarArquivoDosRelatoriosSupabase } from './arquivoDosRelatoriosSupabase.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarFotosDoRelatorioSupabase } from './fotosDoRelatorioDaVisitaSupabase.ts';
import { criarRepositorioDoRelatorioDaVisitaSupabase } from './repositorioDoRelatorioDaVisitaSupabase.ts';

const CHAVE = { fazendaId: FAZENDA_DO_RELATORIO, visitaId: VISITA_DO_RELATORIO };
const ENTREGA: EntregaDoRelatorioMontado = {
  ...CHAVE,
  id: '0190f3a2-7c4e-7a10-9b1d-00000000e001',
  documentoId: '0190f3a2-7c4e-7a10-9b1d-00000000d001',
  documentoVersaoId: '0190f3a2-7c4e-7a10-9b1d-00000000d002',
  numero: 1,
  entreguePor: CONSULTORA,
  entregueEm: instanteDeTeste('2026-12-05T13:00:00Z'),
  comentario: null,
  relatorio: {
    dia: '2026-12-04',
    consultor: 'Renata Alves',
    resumo: 'Texto',
    combinamos: [{ id: 'acao-1', titulo: 'Trocar a boia', responsavel: 'Gerente', prazo: '2026-12-30' }],
    marca: 'marca-1',
    marcaDaEdicao: 'edicao-1',
  },
};
const PDF = new TextEncoder().encode('%PDF-1.7 relatorio de teste');
const CAMINHO = `${FAZENDA_DO_RELATORIO}/${ENTREGA.id}.pdf`;
const OBJETO = `/storage/v1/object/entrega/${CAMINHO}`;
const APAGAR = '/storage/v1/object/entrega';
const RPC = 'rpc/entregar_relatorio_montado_da_visita';
const guardado = () => Response.json({ Key: 'x', Id: 'objeto' });
const jaExiste = () => Response.json({ statusCode: '409', error: 'Duplicate', message: 'x' }, { status: 400 });
const naoExiste = () => Response.json({ statusCode: '404', error: 'not_found', message: 'x' }, { status: 400 });

function cliente(url: string) {
  return criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
}

function linhaDaEntrega(sha256: string, id: string = ENTREGA.id) {
  return {
    id,
    fazenda_id: FAZENDA_DO_RELATORIO,
    documento_id: ENTREGA.documentoId,
    documento_versao_id: ENTREGA.documentoVersaoId,
    numero: 1,
    arquivo_caminho: CAMINHO,
    arquivo_sha256: sha256,
    arquivo_bytes: PDF.length,
    entregue_por: CONSULTORA,
    entregue_em: '2026-12-05T13:00:00+00:00',
    comentario_consultor: null,
  };
}

async function registrar(responder: () => Response) {
  const caminhos: string[] = [];
  let corpo: unknown;
  let resposta: unknown;
  const rotas = { [OBJETO]: guardado, [RPC]: responder, [APAGAR]: () => Response.json([]) };
  await comPostgrestFalso(rotas, async (url, pedidos) => {
    resposta = await criarArquivoDosRelatoriosSupabase(cliente(url))
      .registrar(ENTREGA, PDF)
      .catch((erro: unknown) => erro);
    caminhos.push(...pedidos.map(({ caminho }) => caminho));
    corpo = pedidos.find(({ caminho }) => caminho === RPC)?.corpo;
  });
  return { resposta, corpo, apagou: caminhos.includes(APAGAR) };
}

Deno.test('SAA-267 · a entrega grava o PDF e o relatório congelado', async (t) => {
  const sha256 = await resumoSha256(PDF);

  await t.step('os nomes que a função do banco espera', async () => {
    const { resposta, corpo, apagou } = await registrar(() => Response.json(linhaDaEntrega(sha256)));
    assert.deepEqual(corpo, {
      p_entrega_id: ENTREGA.id,
      p_visita_id: VISITA_DO_RELATORIO,
      p_documento_id: ENTREGA.documentoId,
      p_versao_id: ENTREGA.documentoVersaoId,
      p_numero: 1,
      p_arquivo_caminho: CAMINHO,
      p_arquivo_sha256: sha256,
      p_arquivo_bytes: PDF.length,
      p_autor_id: CONSULTORA,
      p_entregue_em: '2026-12-05T13:00:00.000Z',
      p_relatorio: ENTREGA.relatorio,
    });
    assert.ok(typeof resposta === 'object' && resposta !== null && 'ok' in resposta && resposta.ok === true);
    assert.equal(apagou, false);
  });

  await t.step('outra entrega no meio: desatualizado e o PDF sobrando é apagado', async () => {
    const { resposta, apagou } = await registrar(() => Response.json({ code: '40001', message: 'x' }, { status: 500 }));
    assert.deepEqual(resposta, { ok: false, erro: { codigo: 'registro_desatualizado' } });
    assert.equal(apagou, true);
  });

  await t.step('o banco devolveu a entrega igual de outro toque: o PDF deste é apagado', async () => {
    const outra = '0190f3a2-7c4e-7a10-9b1d-00000000e009';
    assert.equal((await registrar(() => Response.json(linhaDaEntrega(sha256, outra)))).apagou, true);
  });
});

const CAMINHO_PROPRIO = `${FAZENDA_DO_RELATORIO}/${ENTREGA.documentoVersaoId}.pdf`;

async function registrarComCaminhoOcupado(gravadas: ReadonlyArray<object>, responder?: () => Response) {
  const noLugar = new TextEncoder().encode('%PDF-1.7 relatorio de outro toque');
  const sha256 = await resumoSha256(PDF);
  const enviados: string[] = [];
  const apagados: unknown[] = [];
  let corpo: unknown;
  const rotas: RespostasDoPostgrest = {
    [OBJETO]: (pedido) => {
      if (pedido.corpo === undefined) return new Response(noLugar);
      enviados.push(CAMINHO);
      return jaExiste();
    },
    [`${APAGAR}/${CAMINHO_PROPRIO}`]: () => {
      enviados.push(CAMINHO_PROPRIO);
      return guardado();
    },
    [APAGAR]: (pedido) => {
      apagados.push(pedido.corpo);
      return Response.json([]);
    },
    entrega: () => Response.json(gravadas),
    [RPC]: responder ?? (() => Response.json(linhaDaEntrega(sha256))),
  };
  await comPostgrestFalso(rotas, async (url, pedidos) => {
    await criarArquivoDosRelatoriosSupabase(cliente(url))
      .registrar(ENTREGA, PDF)
      .catch((erro: unknown) => erro);
    corpo = pedidos.find(({ caminho }) => caminho === RPC)?.corpo;
  });
  const enviado = (chave: string): unknown =>
    typeof corpo === 'object' && corpo !== null ? Reflect.get(corpo, chave) : undefined;
  const pedido = [enviado('p_entrega_id'), enviado('p_arquivo_caminho'), enviado('p_arquivo_sha256')];
  return { enviados, apagados, pedido, sha256, shaNoLugar: await resumoSha256(noLugar) };
}

Deno.test('SAA-267 · dois toques com o mesmo id nunca dividem o mesmo arquivo', async (t) => {
  await t.step('caminho ocupado e sem entrega: esta tentativa usa um arquivo só dela', async () => {
    const { enviados, apagados, pedido, sha256 } = await registrarComCaminhoOcupado([]);
    assert.deepEqual(enviados, [CAMINHO, CAMINHO_PROPRIO]);
    assert.deepEqual(pedido, [ENTREGA.documentoVersaoId, CAMINHO_PROPRIO, sha256]);
    assert.deepEqual(apagados, [{ prefixes: [CAMINHO_PROPRIO] }]);
  });

  await t.step('com entrega gravada, o arquivo dela nunca é tocado', async () => {
    const { enviados, apagados, pedido, shaNoLugar } = await registrarComCaminhoOcupado([{ id: ENTREGA.id }]);
    assert.deepEqual(enviados, [CAMINHO]);
    assert.deepEqual(pedido, [ENTREGA.id, CAMINHO, shaNoLugar]);
    assert.deepEqual(apagados, []);
  });

  await t.step('recusada pelo banco, só o arquivo desta tentativa é apagado', async () => {
    const recusa = () => Response.json({ code: '40001', message: 'x' }, { status: 500 });
    const { apagados } = await registrarComCaminhoOcupado([], recusa);
    assert.deepEqual(apagados, [{ prefixes: [CAMINHO_PROPRIO] }]);
  });
});

Deno.test('SAA-267 · sem a resposta do banco, o PDF fica: a entrega pode ter sido gravada', async () => {
  const semResposta = () => new Response('<html>502</html>', { status: 502 });
  assert.equal((await registrar(semResposta)).apagou, false);
});

Deno.test('SAA-267 · o resumo guarda pela função do banco e a base traz visita e fotos', async () => {
  const rotas = {
    'rpc/guardar_relatorio_da_visita': () => Response.json(null),
    'rpc/fontes_do_relatorio_da_visita': () => Response.json(fontesNoBanco({ fotos: [fotoNoBanco(fotoNumero(1))] })),
  };
  await comPostgrestFalso(rotas, async (url, pedidos) => {
    const repositorio = criarRepositorioDoRelatorioDaVisitaSupabase(cliente(url));
    const base = await repositorio.lerBase(VISITA_DO_RELATORIO);
    assert.ok(base.ok && base.valor.visita?.id === VISITA_DO_RELATORIO);
    assert.deepEqual(
      base.valor.fotos.map(({ id }) => id),
      [fotoNumero(1)],
    );
    const gravado = await repositorio.guardar({
      chave: ENTREGA.id,
      autorId: CONSULTORA,
      versaoEsperada: 0,
      comando: { tipo: 'salvar_resumo', resumo: 'Texto', lido: null },
      registro: {
        id: VISITA_DO_RELATORIO,
        fazendaId: FAZENDA_DO_RELATORIO,
        versao: 1,
        resumo: 'Texto',
        fotos: [{ fotoId: fotoNumero(1), vai: false }],
        atualizadoPor: CONSULTORA,
        atualizadoEm: '2026-12-05T13:00:00.000Z',
      },
    });
    assert.ok(gravado.ok);
    assert.deepEqual(pedidos.at(-1)?.corpo, {
      p_chave: ENTREGA.id,
      p_autor_id: CONSULTORA,
      p_versao_esperada: 0,
      p_conteudo: { tipo: 'salvar_resumo', resumo: 'Texto', lido: null },
      p_linha: {
        visita_id: VISITA_DO_RELATORIO,
        fazenda_id: FAZENDA_DO_RELATORIO,
        versao: 1,
        resumo: 'Texto',
        fotos: [{ fotoId: fotoNumero(1), vai: false }],
        atualizado_por: CONSULTORA,
        atualizado_em: '2026-12-05T13:00:00.000Z',
      },
    });
  });
});

Deno.test('SAA-267 · as fotos do relatório no armazenamento', async (t) => {
  const foto = { id: fotoNumero(1), caminho: 'original/1.jpg' };
  const caminhoReduzida = `${FAZENDA_DO_RELATORIO}/${VISITA_DO_RELATORIO}/${foto.id}.jpg`;
  const reduzida = `/storage/v1/object/relatorio-fotos/${caminhoReduzida}`;
  const original = '/storage/v1/object/campo-fotos/original/1.jpg';
  const jpeg = () => new Response(jpegDeTeste(1200, 900));

  async function abrir(rotas: RespostasDoPostgrest) {
    let origens: ReadonlyArray<string> = [];
    await comPostgrestFalso(rotas, async (url) => {
      const abertas = await criarFotosDoRelatorioSupabase(cliente(url)).abrir(CHAVE, [foto]);
      origens = abertas.map(({ origem }) => origem);
    });
    return origens;
  }

  await t.step('abre a reduzida, senão a original, senão nenhuma', async () => {
    assert.deepEqual(await abrir({ [reduzida]: jpeg, [original]: jpeg }), ['reduzida']);
    assert.deepEqual(await abrir({ [reduzida]: naoExiste, [original]: jpeg }), ['original']);
    assert.deepEqual(await abrir({ [reduzida]: naoExiste, [original]: naoExiste }), []);
  });

  await t.step('guardar a mesma foto de novo não troca a primeira', async () => {
    for (const [responder, valor] of [
      [guardado, 'primeira_vez'],
      [jaExiste, 'ja_guardada'],
    ] as const) {
      await comPostgrestFalso({ [reduzida]: responder }, async (url) => {
        const fotos = criarFotosDoRelatorioSupabase(cliente(url));
        assert.deepEqual(await fotos.guardar(caminhoReduzida, jpegDeTeste(1200, 900)), { ok: true, valor });
      });
    }
  });
});

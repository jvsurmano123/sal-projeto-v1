import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { criarArmazenamentoDosAnexos, type PedidoDeAnexo } from './anexosDoServidor.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';

const DESPESA = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const ANEXO = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const CONSULTOR = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const OUTRA_PESSOA = '0190f3a2-7c4e-7a10-9b1d-0000000000c2';
const CAMINHO = `despesa/${DESPESA}/${ANEXO}.jpg`;
const OBJETO = `/storage/v1/object/anexos/${CAMINHO}`;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

const PEDIDO: PedidoDeAnexo = {
  usuarioId: CONSULTOR,
  anexoId: ANEXO,
  donoTipo: 'despesa',
  donoId: DESPESA,
  jpeg: JPEG,
};

const linhaDaDespesa = (consultorId: string, situacao: string) => () =>
  Response.json([{ consultor_id: consultorId, situacao }]);
const semLinha = () => Response.json([]);
const objetoGuardado = () => Response.json({ Key: `anexos/${CAMINHO}`, Id: 'objeto' });

type Rotas = {
  readonly despesa: RespostasDoPostgrest[string];
  readonly anexo: RespostasDoPostgrest[string];
  readonly objeto?: RespostasDoPostgrest[string];
  readonly chamado?: RespostasDoPostgrest[string];
  readonly caminhoDoObjeto?: string;
};

async function guardar(rotas: Rotas, pedido: PedidoDeAnexo = PEDIDO) {
  let resultado: unknown;
  let caminhos: ReadonlyArray<string> = [];
  let gravado: unknown;
  await comPostgrestFalso(
    {
      despesa_do_consultor: rotas.despesa,
      anexo: rotas.anexo,
      ...(rotas.chamado === undefined ? {} : { chamado: rotas.chamado }),
      ...(rotas.objeto === undefined ? {} : { [rotas.caminhoDoObjeto ?? OBJETO]: rotas.objeto }),
    },
    async (url, pedidos) => {
      resultado = await criarArmazenamentoDosAnexos(
        criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO }),
      )(pedido);
      caminhos = pedidos.map(({ caminho }) => caminho);
      gravado = pedidos.filter(({ caminho, corpo }) => caminho === 'anexo' && corpo !== undefined).at(-1)?.corpo;
    },
  );
  return { resultado, caminhos, gravado };
}

Deno.test('D-976 · guardar-anexo no bucket privado com dono tipado', async (t) => {
  await t.step('JPEG de despesa lançada vai para o bucket e para a tabela', async () => {
    const { resultado, caminhos, gravado } = await guardar({
      despesa: linhaDaDespesa(CONSULTOR, 'lancada'),
      anexo: semLinha,
      objeto: objetoGuardado,
    });
    assert.deepEqual(resultado, { ok: true, valor: { caminho: CAMINHO, repeticao: 'primeira_vez' } });
    assert.deepEqual(caminhos, ['despesa_do_consultor', 'anexo', OBJETO, 'anexo']);
    assert.deepEqual(gravado, {
      id: ANEXO,
      dono_tipo: 'despesa',
      dono_id: DESPESA,
      caminho: CAMINHO,
      bytes: 6,
      enviado_por: CONSULTOR,
    });
  });

  await t.step('ENG-090 · o mesmo anexo devolve ja_guardada sem subir de novo', async () => {
    const { resultado, caminhos } = await guardar({
      despesa: linhaDaDespesa(CONSULTOR, 'lancada'),
      anexo: () => Response.json([{ caminho: CAMINHO }]),
    });
    assert.deepEqual(resultado, { ok: true, valor: { caminho: CAMINHO, repeticao: 'ja_guardada' } });
    assert.deepEqual(caminhos, ['despesa_do_consultor', 'anexo']);
  });

  await t.step('anexo que já existe no storage com a linha gravada é sucesso', async () => {
    const { resultado } = await guardar({
      despesa: linhaDaDespesa(CONSULTOR, 'lancada'),
      anexo: (pedido) =>
        pedido.corpo === undefined
          ? Response.json([])
          : Response.json({ code: '23505', message: 'duplicada' }, { status: 409 }),
      objeto: () => Response.json({ statusCode: '409', message: 'existe' }, { status: 400 }),
    });
    assert.deepEqual(resultado, { ok: true, valor: { caminho: CAMINHO, repeticao: 'ja_guardada' } });
  });

  await t.step('D-976 · assinatura inválida e arquivo acima de 2 MB não saem do servidor', async () => {
    const { resultado: invalido, caminhos: nenhum } = await guardar(
      { despesa: linhaDaDespesa(CONSULTOR, 'lancada'), anexo: semLinha },
      { ...PEDIDO, jpeg: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) },
    );
    assert.deepEqual(invalido, { ok: false, erro: { codigo: 'anexo_invalido' } });
    assert.deepEqual(nenhum, []);
    const grande = new Uint8Array(2_097_153);
    grande.set([0xff, 0xd8, 0xff]);
    const { resultado: acima, caminhos: outro } = await guardar(
      { despesa: linhaDaDespesa(CONSULTOR, 'lancada'), anexo: semLinha },
      { ...PEDIDO, jpeg: grande },
    );
    assert.deepEqual(acima, { ok: false, erro: { codigo: 'anexo_grande_demais' } });
    assert.deepEqual(outro, []);
  });

  await t.step('T-108 · a foto do recibo sobe antes de a despesa existir no banco', async () => {
    const { resultado, caminhos } = await guardar({ despesa: semLinha, anexo: semLinha, objeto: objetoGuardado });
    assert.deepEqual(resultado, { ok: true, valor: { caminho: CAMINHO, repeticao: 'primeira_vez' } });
    assert.deepEqual(caminhos, ['despesa_do_consultor', 'anexo', OBJETO, 'anexo']);
  });

  await t.step('E3 · a recusada aceita a foto nova do recibo para ser corrigida', async () => {
    const { resultado } = await guardar({
      despesa: linhaDaDespesa(CONSULTOR, 'recusada'),
      anexo: semLinha,
      objeto: objetoGuardado,
    });
    assert.deepEqual(resultado, { ok: true, valor: { caminho: CAMINHO, repeticao: 'primeira_vez' } });
  });

  await t.step('dono tipado: despesa de outra pessoa ou já enviada é recusada', async () => {
    const deOutra = await guardar({
      despesa: linhaDaDespesa(OUTRA_PESSOA, 'lancada'),
      anexo: semLinha,
      objeto: objetoGuardado,
    });
    assert.deepEqual(deOutra.resultado, { ok: false, erro: { codigo: 'anexo_de_outra_pessoa' } });
    assert.deepEqual(deOutra.caminhos, ['despesa_do_consultor']);
    const enviada = await guardar({
      despesa: linhaDaDespesa(CONSULTOR, 'enviada'),
      anexo: semLinha,
      objeto: objetoGuardado,
    });
    assert.deepEqual(enviada.resultado, { ok: false, erro: { codigo: 'despesa_ja_enviada' } });
  });

  await t.step('E15 · a captura do chamado é do próprio autor, com o chamado aberto e uma só', async () => {
    const chamadoId = '0190f3a2-7c4e-7a10-9b1d-0000000000e9';
    const pedido: PedidoDeAnexo = { ...PEDIDO, donoTipo: 'chamado', donoId: chamadoId };
    const caminhoDoObjeto = `/storage/v1/object/anexos/chamado/${chamadoId}/${ANEXO}.jpg`;
    const linhaDoChamado = (autorId: string, situacao: string) => () =>
      Response.json([{ autor_id: autorId, situacao }]);
    const guardado = await guardar(
      {
        despesa: semLinha,
        anexo: semLinha,
        chamado: linhaDoChamado(CONSULTOR, 'aberto'),
        objeto: objetoGuardado,
        caminhoDoObjeto,
      },
      pedido,
    );
    assert.deepEqual(guardado.resultado, {
      ok: true,
      valor: { caminho: `chamado/${chamadoId}/${ANEXO}.jpg`, repeticao: 'primeira_vez' },
    });
    assert.equal(guardado.caminhos.includes('despesa_do_consultor'), false);
    const deOutra = await guardar(
      { despesa: semLinha, anexo: semLinha, chamado: linhaDoChamado(OUTRA_PESSOA, 'aberto') },
      pedido,
    );
    assert.deepEqual(deOutra.resultado, { ok: false, erro: { codigo: 'chamado_de_outra_pessoa' } });
    const respondido = await guardar(
      { despesa: semLinha, anexo: semLinha, chamado: linhaDoChamado(CONSULTOR, 'respondido') },
      pedido,
    );
    assert.deepEqual(respondido.resultado, { ok: false, erro: { codigo: 'chamado_ja_respondido' } });
    const inexistente = await guardar({ despesa: semLinha, anexo: semLinha, chamado: semLinha }, pedido);
    assert.deepEqual(inexistente.resultado, { ok: false, erro: { codigo: 'chamado_nao_encontrado' } });
    const segunda = await guardar(
      {
        despesa: semLinha,
        anexo: () => Response.json([{ id: 'outra' }]),
        chamado: linhaDoChamado(CONSULTOR, 'aberto'),
      },
      pedido,
    );
    assert.deepEqual(segunda.resultado, { ok: false, erro: { codigo: 'chamado_ja_tem_captura' } });
    assert.equal(
      segunda.caminhos.some((caminho) => caminho.startsWith('/storage')),
      false,
    );
  });
});

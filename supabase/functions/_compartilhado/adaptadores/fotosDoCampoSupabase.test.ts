import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarFotosDoCampoSupabase } from './fotosDoCampoSupabase.ts';

const CAMINHO = 'fazenda/evento/foto.jpg';
const OBJETO = `/storage/v1/object/campo-fotos/${CAMINHO}`;
const FOTO = {
  id: 'foto',
  fazendaId: 'fazenda',
  eventoId: 'evento',
  tiradaEm: '2026-12-03T10:00:00.000Z',
  latitude: null,
  longitude: null,
  precisaoM: null,
  jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xe0]),
  caminho: CAMINHO,
  enviadaPor: 'vaqueiro',
};

async function gravar(rotas: RespostasDoPostgrest) {
  let resultado: unknown;
  let caminhos: ReadonlyArray<string> = [];
  let linha: unknown;
  await comPostgrestFalso(rotas, async (url, pedidos) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    resultado = await criarFotosDoCampoSupabase(cliente).gravar(FOTO);
    caminhos = pedidos.map(({ caminho }) => caminho);
    linha = pedidos.find(({ caminho }) => caminho === 'evento_foto')?.corpo;
  });
  return { resultado, caminhos, linha };
}

const guardado = () => Response.json({ Key: `campo-fotos/${CAMINHO}`, Id: 'objeto' });
const jaGuardado = () => Response.json({ statusCode: '409', error: 'Duplicate', message: 'existe' }, { status: 400 });

Deno.test('D-729 · a foto vai para o bucket privado e depois para a tabela', async (t) => {
  await t.step('envia o JPEG e grava a linha com o tamanho', async () => {
    const { resultado, caminhos, linha } = await gravar({
      [OBJETO]: guardado,
      evento_foto: () => new Response(null, { status: 201 }),
    });
    assert.deepEqual(resultado, { ok: true, valor: null });
    assert.deepEqual(caminhos, [OBJETO, 'evento_foto']);
    assert.deepEqual(linha, {
      id: 'foto',
      fazenda_id: 'fazenda',
      evento_id: 'evento',
      caminho: CAMINHO,
      bytes: 4,
      tirada_em: '2026-12-03T10:00:00.000Z',
      latitude: null,
      longitude: null,
      precisao_m: null,
      enviada_por: 'vaqueiro',
    });
  });

  const linhaRepetidaDo = (evento: string) => {
    const respostas = [
      Response.json({ code: '23505', message: 'duplicada' }, { status: 409 }),
      Response.json([{ evento_id: evento }]),
    ];
    return () => respostas.shift() ?? new Response(null, { status: 500 });
  };

  await t.step('reenvio com o arquivo e a linha já guardados é sucesso', async () => {
    const { resultado } = await gravar({ [OBJETO]: jaGuardado, evento_foto: linhaRepetidaDo('evento') });
    assert.deepEqual(resultado, { ok: true, valor: null });
  });

  await t.step('SAA-263 · linha repetida de outro lançamento não vira sucesso', async () => {
    const { resultado } = await gravar({ [OBJETO]: guardado, evento_foto: linhaRepetidaDo('outro') });
    assert.deepEqual(resultado, { ok: false, erro: { codigo: 'falha_no_servidor' } });
  });

  await t.step('falha no storage não grava a linha', async () => {
    const { resultado, caminhos } = await gravar({
      [OBJETO]: () => Response.json({ statusCode: '500', message: 'erro' }, { status: 500 }),
    });
    assert.deepEqual(resultado, { ok: false, erro: { codigo: 'falha_no_servidor' } });
    assert.deepEqual(caminhos, [OBJETO]);
  });
});

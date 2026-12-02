import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarConsultaDoSegundoFatorSupabase } from './consultaDoSegundoFatorSupabase.ts';

const USUARIO = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';

type Chamada = { readonly caminho: string; readonly corpo: unknown; readonly perfil: string | null };

async function consultarCom(resposta: () => Response) {
  const chamadas: Chamada[] = [];
  const servidor = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => undefined }, async (requisicao) => {
    chamadas.push({
      caminho: new URL(requisicao.url).pathname,
      corpo: await requisicao.json(),
      perfil: requisicao.headers.get('content-profile'),
    });
    return resposta();
  });
  try {
    const cliente = criarClienteDoServidor({
      urlDoSupabase: `http://127.0.0.1:${String(servidor.addr.port)}`,
      chaveDeServico: 'chave-de-servico-de-teste',
    });
    const exige = await criarConsultaDoSegundoFatorSupabase(cliente)(USUARIO);
    return { exige, chamadas };
  } finally {
    await servidor.shutdown();
  }
}

Deno.test('D-740 · a Edge Function pergunta ao banco se o usuário precisa de segundo fator', async (t) => {
  await t.step('chama central.exige_segundo_fator com o id do usuário', async () => {
    const { exige, chamadas } = await consultarCom(() => Response.json(true));

    assert.equal(exige, true);
    assert.deepEqual(chamadas, [
      { caminho: '/rest/v1/rpc/exige_segundo_fator', corpo: { p_usuario_id: USUARIO }, perfil: 'central' },
    ]);
  });

  await t.step('usuário da fazenda não precisa', async () => {
    assert.equal((await consultarCom(() => Response.json(false))).exige, false);
  });

  await t.step('banco com defeito é defeito do servidor, nunca "não precisa"', async () => {
    await assert.rejects(
      () => consultarCom(() => Response.json({ code: 'XX000', message: 'x' }, { status: 500 })),
      ErroInterno,
    );
  });
});

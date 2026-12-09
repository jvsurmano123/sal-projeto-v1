import assert from 'node:assert/strict';
import { verificarContratoDoEnviadorDeEmail } from '@central/aplicacao/testes';
import { DOMINIO_INTERNO } from '@central/dominio';
import { criarEnviadorDeEmailBrevo, type OpcoesDoEnviadorBrevo } from './enviadorDeEmailBrevo.ts';

const CHAVE = 'chave-de-teste-nao-vaza';
const REMETENTE = 'Central Máxima <nao-responda@central.teste>';

type PedidoAoBrevo = {
  readonly chave: string | null;
  readonly corpo: unknown;
};

type Resposta = () => Response | Promise<Response>;

function primeiro(pedidos: ReadonlyArray<PedidoAoBrevo>): PedidoAoBrevo {
  const pedido = pedidos[0];
  if (pedido === undefined) throw new Error('nenhum pedido chegou ao Brevo');
  return pedido;
}

async function comBrevoFalso(
  responder: Resposta,
  executar: (url: string, pedidos: ReadonlyArray<PedidoAoBrevo>) => Promise<void>,
): Promise<void> {
  const pedidos: PedidoAoBrevo[] = [];
  const servidor = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => undefined }, async (requisicao) => {
    const texto = await requisicao.text();
    pedidos.push({
      chave: requisicao.headers.get('api-key'),
      corpo: texto === '' ? undefined : JSON.parse(texto),
    });
    return await responder();
  });
  try {
    await executar(`http://127.0.0.1:${String(servidor.addr.port)}/v3/smtp/email`, pedidos);
  } finally {
    await servidor.shutdown();
  }
}

function enviador(url: string, opcoes: Partial<OpcoesDoEnviadorBrevo> = {}) {
  return criarEnviadorDeEmailBrevo({
    url,
    lerVariavel: (nome) => (nome === 'BREVO_API_KEY' ? CHAVE : nome === 'EMAIL_REMETENTE' ? REMETENTE : undefined),
    ...opcoes,
  });
}

const MENSAGEM = { para: 'pessoa@fazenda.teste', assunto: 'Assunto', texto: 'Corpo' };

Deno.test('D-1000 · D-996 · adaptador do Brevo', async (t) => {
  await t.step('cumpre o contrato da porta', async () => {
    const respostas: Resposta[] = [
      () => Response.json({ messageId: 'mensagem-1' }, { status: 201 }),
      () => Response.json({ messageId: 'mensagem-2' }, { status: 201 }),
    ];
    await comBrevoFalso(
      () => respostas.shift()?.() ?? Response.json({}, { status: 500 }),
      async (url) => {
        await verificarContratoDoEnviadorDeEmail(() => enviador(url));
      },
    );
  });

  await t.step('manda o remetente do ambiente, a pessoa e o texto, sem expor a chave no erro', async () => {
    await comBrevoFalso(
      () => Response.json({ messageId: 'mensagem-1' }, { status: 201 }),
      async (url, pedidos) => {
        const resultado = await enviador(url).enviar(MENSAGEM);

        assert.deepEqual(resultado, { ok: true, valor: null });
        assert.equal(pedidos.length, 1);
        assert.equal(primeiro(pedidos).chave, CHAVE);
        assert.deepEqual(primeiro(pedidos).corpo, {
          sender: { email: 'nao-responda@central.teste', name: 'Central Máxima' },
          to: [{ email: MENSAGEM.para }],
          subject: MENSAGEM.assunto,
          textContent: MENSAGEM.texto,
        });
      },
    );
  });

  await t.step('remetente só com o endereço também vale', async () => {
    await comBrevoFalso(
      () => Response.json({ messageId: 'mensagem-1' }, { status: 201 }),
      async (url, pedidos) => {
        const resultado = await criarEnviadorDeEmailBrevo({
          url,
          lerVariavel: (nome) =>
            nome === 'BREVO_API_KEY' ? CHAVE : nome === 'EMAIL_REMETENTE' ? 'nao-responda@central.teste' : undefined,
        }).enviar(MENSAGEM);

        assert.ok(resultado.ok);
        const corpo = primeiro(pedidos).corpo;
        assert.ok(typeof corpo === 'object' && corpo !== null && 'sender' in corpo);
        assert.deepEqual(corpo.sender, { email: 'nao-responda@central.teste' });
      },
    );
  });

  await t.step('sem chave, recusa com email_nao_configurado e não chama o fornecedor', async () => {
    await comBrevoFalso(
      () => Response.json({ messageId: 'mensagem-1' }, { status: 201 }),
      async (url, pedidos) => {
        const semChave = criarEnviadorDeEmailBrevo({
          url,
          lerVariavel: (nome) => (nome === 'EMAIL_REMETENTE' ? REMETENTE : undefined),
        });

        assert.deepEqual(await semChave.enviar(MENSAGEM), { ok: false, erro: { codigo: 'email_nao_configurado' } });
        assert.equal(pedidos.length, 0);
      },
    );
  });

  await t.step('sem remetente, recusa com email_nao_configurado', async () => {
    await comBrevoFalso(
      () => Response.json({ messageId: 'mensagem-1' }, { status: 201 }),
      async (url, pedidos) => {
        const semRemetente = criarEnviadorDeEmailBrevo({
          url,
          lerVariavel: (nome) => (nome === 'BREVO_API_KEY' ? CHAVE : undefined),
        });

        assert.deepEqual(await semRemetente.enviar(MENSAGEM), {
          ok: false,
          erro: { codigo: 'email_nao_configurado' },
        });
        assert.equal(pedidos.length, 0);
      },
    );
  });

  await t.step('nunca chama o fornecedor para o domínio interno das pessoas sem e-mail', async () => {
    await comBrevoFalso(
      () => Response.json({ messageId: 'mensagem-1' }, { status: 201 }),
      async (url, pedidos) => {
        const resultado = await enviador(url).enviar({ ...MENSAGEM, para: `pessoa@${DOMINIO_INTERNO}` });

        assert.deepEqual(resultado, { ok: false, erro: { codigo: 'destinatario_interno' } });
        assert.equal(pedidos.length, 0);
      },
    );
  });

  await t.step('erro passageiro do fornecedor é tentado de novo uma vez', async () => {
    const respostas: Resposta[] = [
      () => Response.json({ message: 'indisponível' }, { status: 503 }),
      () => Response.json({ messageId: 'mensagem-1' }, { status: 201 }),
    ];
    await comBrevoFalso(
      () => respostas.shift()?.() ?? Response.json({}, { status: 500 }),
      async (url, pedidos) => {
        const resultado = await enviador(url).enviar(MENSAGEM);

        assert.ok(resultado.ok);
        assert.equal(pedidos.length, 2);
      },
    );
  });

  await t.step('erro do fornecedor que insiste vira falha com o status', async () => {
    await comBrevoFalso(
      () => Response.json({ message: 'indisponível' }, { status: 500 }),
      async (url, pedidos) => {
        const resultado = await enviador(url).enviar(MENSAGEM);

        assert.deepEqual(resultado, { ok: false, erro: { codigo: 'falha_do_fornecedor', situacao: 500 } });
        assert.equal(pedidos.length, 2);
      },
    );
  });

  await t.step('erro de requisição do fornecedor não é repetido', async () => {
    await comBrevoFalso(
      () => Response.json({ message: 'chave recusada' }, { status: 401 }),
      async (url, pedidos) => {
        const resultado = await enviador(url).enviar(MENSAGEM);

        assert.deepEqual(resultado, { ok: false, erro: { codigo: 'falha_do_fornecedor', situacao: 401 } });
        assert.equal(pedidos.length, 1);
      },
    );
  });

  await t.step('resposta de sucesso fora do formato vira resposta inválida', async () => {
    await comBrevoFalso(
      () => Response.json({}, { status: 201 }),
      async (url) => {
        const resultado = await enviador(url).enviar(MENSAGEM);

        assert.deepEqual(resultado, { ok: false, erro: { codigo: 'resposta_do_fornecedor_invalida' } });
      },
    );
  });

  await t.step('demora acima do prazo vira tempo_esgotado depois das tentativas', async () => {
    await comBrevoFalso(
      async () => {
        await new Promise((resolver) => setTimeout(resolver, 200));
        return Response.json({ messageId: 'mensagem-1' }, { status: 201 });
      },
      async (url, pedidos) => {
        const iniciado = performance.now();
        const resultado = await enviador(url, { prazoMs: 25, tentativas: 2 }).enviar(MENSAGEM);
        const decorrido = performance.now() - iniciado;

        assert.deepEqual(resultado, { ok: false, erro: { codigo: 'tempo_esgotado' } });
        assert.equal(pedidos.length, 2);
        assert.ok(decorrido < 1500);
      },
    );
  });
});

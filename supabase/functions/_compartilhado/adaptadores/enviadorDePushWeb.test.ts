import assert from 'node:assert/strict';
import { criarEnviarPush, type InscricaoDePush, type RepositorioDasInscricoesDePush } from '@central/aplicacao';
import { criarMedidorDeUsoEmMemoria, criarRelogioEmMemoria, type ServicoEmMemoria } from '@central/aplicacao/testes';
import { sucesso } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { paraBase64Url } from './cifraDoWebPush.ts';
import { criarEnviadorDePushWeb } from './enviadorDePushWeb.ts';

type PedidoAoServico = {
  readonly caminho: string;
  readonly autorizacao: string | null;
  readonly codificacao: string | null;
  readonly ttl: string | null;
  readonly bytes: number;
};

const SERVICO_DE_PUSH: ServicoEmMemoria = {
  servico: 'push',
  ligado: true,
  tipoDeLimite: 'quantidade_por_dia',
  limite: 2000,
  limitePorPessoa: null,
  somenteNoCliente: false,
};

const MENSAGEM = { titulo: 'Mortalidade', texto: '6 mortes', destino: '/alertas', etiqueta: 'aviso:alerta' };

async function chavesDoServidor() {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
  return {
    publica: paraBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))),
    privada: jwk.d ?? '',
  };
}

async function chavesDoAparelho() {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  return {
    p256dh: paraBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))),
    auth: paraBase64Url(crypto.getRandomValues(new Uint8Array(16))),
  };
}

async function comServicoDePushFalso(
  situacaoDe: (caminho: string) => number,
  executar: (base: string, pedidos: ReadonlyArray<PedidoAoServico>) => Promise<void>,
): Promise<void> {
  const pedidos: PedidoAoServico[] = [];
  const servidor = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => undefined }, async (requisicao) => {
    const corpo = new Uint8Array(await requisicao.arrayBuffer());
    const caminho = new URL(requisicao.url).pathname;
    pedidos.push({
      caminho,
      autorizacao: requisicao.headers.get('authorization'),
      codificacao: requisicao.headers.get('content-encoding'),
      ttl: requisicao.headers.get('ttl'),
      bytes: corpo.length,
    });
    return new Response(null, { status: situacaoDe(caminho), headers: { connection: 'close' } });
  });
  try {
    await executar(`http://127.0.0.1:${String(servidor.addr.port)}`, pedidos);
  } finally {
    await servidor.shutdown();
  }
}

function repositorio(inscricoes: InscricaoDePush[]): RepositorioDasInscricoesDePush {
  return {
    lerDaPessoa: () => Promise.resolve(sucesso([...inscricoes])),
    apagar: (id) => {
      const posicao = inscricoes.findIndex((inscricao) => inscricao.id === id);
      if (posicao >= 0) inscricoes.splice(posicao, 1);
      return Promise.resolve(sucesso(null));
    },
  };
}

async function cenario(base: string, caminhos: ReadonlyArray<string>, servico: ServicoEmMemoria = SERVICO_DE_PUSH) {
  const chaves = await chavesDoServidor();
  const inscricoes: InscricaoDePush[] = [];
  for (const caminho of caminhos) {
    const aparelho = await chavesDoAparelho();
    inscricoes.push({
      id: caminho,
      endpoint: `https://fcm.googleapis.com/${caminho}`,
      chaveP256dh: aparelho.p256dh,
      chaveAuth: aparelho.auth,
    });
  }
  const medidor = criarMedidorDeUsoEmMemoria({
    servicos: [servico],
    relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-12T12:00:00Z')),
  });
  const enviador = criarEnviadorDePushWeb({
    lerVariavel: (nome) =>
      ({
        PUSH_VAPID_CHAVE_PUBLICA: chaves.publica,
        PUSH_VAPID_CHAVE_PRIVADA: chaves.privada,
        PUSH_VAPID_CONTATO: 'avisos@central.teste',
      })[nome],
    agoraEmSegundos: () => 1_800_000_000,
    buscar: (endereco, pedido) => fetch(`${base}${new URL(endereco).pathname}`, pedido),
  });
  return {
    chaves,
    inscricoes,
    medidor,
    enviador,
    enviarPush: criarEnviarPush({ medidor, enviador, inscricoes: repositorio(inscricoes) }),
  };
}

Deno.test('D5 · D-1000 · adaptador de Web Push com VAPID e o medidor', async (t) => {
  await t.step('envio com sucesso: corpo cifrado, VAPID e consumo confirmado', async () => {
    await comServicoDePushFalso(
      () => 201,
      async (base, pedidos) => {
        const { chaves, enviarPush, medidor } = await cenario(base, ['celular']);
        const resultado = await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM });
        assert.deepEqual(resultado, { ok: true, valor: { situacao: 'enviado', aparelhos: 1 } });
        const [pedido] = pedidos;
        assert.ok(pedido);
        assert.equal(pedido.caminho, '/celular');
        assert.equal(pedido.codificacao, 'aes128gcm');
        assert.equal(pedido.ttl, '86400');
        assert.match(pedido.autorizacao ?? '', new RegExp(`^vapid t=[^ ]+, k=${chaves.publica}$`));
        assert.ok(pedido.bytes > 86 + 17);
        assert.deepEqual(
          medidor.consumos.map(({ servico, quantidade, confirmado }) => [servico, quantidade, confirmado]),
          [['push', 1, true]],
        );
      },
    );
  });

  await t.step('404 e 410 apagam a inscrição e não consomem cota', async () => {
    await comServicoDePushFalso(
      (caminho) => (caminho === '/sumiu' ? 404 : 410),
      async (base) => {
        const { enviarPush, inscricoes, medidor } = await cenario(base, ['sumiu', 'expirou']);
        const resultado = await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM });
        assert.deepEqual(resultado, { ok: true, valor: { situacao: 'sem_inscricao' } });
        assert.equal(inscricoes.length, 0);
        assert.deepEqual(
          medidor.consumos.map(({ quantidade }) => quantidade),
          [0, 0],
        );
      },
    );
  });

  await t.step('o limite do medidor é respeitado: no teto, nada sai', async () => {
    await comServicoDePushFalso(
      () => 201,
      async (base, pedidos) => {
        const { enviarPush } = await cenario(base, ['um', 'dois', 'tres'], { ...SERVICO_DE_PUSH, limite: 2 });
        const resultado = await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM });
        assert.deepEqual(resultado, { ok: true, valor: { situacao: 'enviado', aparelhos: 2 } });
        assert.deepEqual(pedidos.map(({ caminho }) => caminho).sort(), ['/dois', '/um']);
        const depois = await enviarPush({ usuarioId: 'u1', mensagem: MENSAGEM });
        assert.deepEqual(depois, { ok: false, erro: { codigo: 'sem_cota' } });
        assert.equal(pedidos.length, 2);
      },
    );
  });

  await t.step('erro do serviço de push fica como falha do fornecedor e mantém a inscrição', async () => {
    await comServicoDePushFalso(
      () => 503,
      async (base) => {
        const { enviador, inscricoes } = await cenario(base, ['celular']);
        const [inscricao] = inscricoes;
        assert.ok(inscricao);
        const resultado = await enviador.enviar(inscricao, MENSAGEM);
        assert.deepEqual(resultado, { ok: false, erro: { codigo: 'falha_do_fornecedor', situacao: 503 } });
      },
    );
  });

  await t.step('sem as chaves VAPID nos secrets o push fica não configurado', async () => {
    const enviador = criarEnviadorDePushWeb({ lerVariavel: () => undefined });
    const resultado = await enviador.enviar(
      { id: 'i', endpoint: 'https://push.teste/x', chaveP256dh: 'p', chaveAuth: 'a' },
      MENSAGEM,
    );
    assert.deepEqual(resultado, { ok: false, erro: { codigo: 'push_nao_configurado' } });
  });

  await t.step(
    'inscrição com chaves inválidas, fora de https ou de serviço de push desconhecido é tratada como expirada',
    async () => {
      await comServicoDePushFalso(
        () => 201,
        async (base, pedidos) => {
          const { enviador } = await cenario(base, []);
          const invalida = await enviador.enviar(
            { id: 'i', endpoint: 'https://fcm.googleapis.com/x', chaveP256dh: 'AAAA', chaveAuth: 'AAAA' },
            MENSAGEM,
          );
          const insegura = await enviador.enviar(
            { id: 'j', endpoint: 'http://fcm.googleapis.com/x', chaveP256dh: 'AAAA', chaveAuth: 'AAAA' },
            MENSAGEM,
          );
          const desconhecida = await enviador.enviar(
            { id: 'k', endpoint: 'https://servidor-interno.exemplo/x', chaveP256dh: 'AAAA', chaveAuth: 'AAAA' },
            MENSAGEM,
          );
          assert.deepEqual(desconhecida, { ok: false, erro: { codigo: 'inscricao_expirada' } });
          assert.deepEqual(invalida, { ok: false, erro: { codigo: 'inscricao_expirada' } });
          assert.deepEqual(insegura, { ok: false, erro: { codigo: 'inscricao_expirada' } });
          assert.equal(pedidos.length, 0);
        },
      );
    },
  );

  await t.step('redirecionamento do serviço de push não é seguido', async () => {
    await comServicoDePushFalso(
      () => 302,
      async (base, pedidos) => {
        const { enviador, inscricoes } = await cenario(base, ['celular']);
        const [inscricao] = inscricoes;
        assert.ok(inscricao);
        const resultado = await enviador.enviar(inscricao, MENSAGEM);
        assert.deepEqual(resultado, { ok: false, erro: { codigo: 'falha_do_fornecedor', situacao: 302 } });
        assert.equal(pedidos.length, 1);
      },
    );
  });

  await t.step('serviço de push fora do ar vira falha do fornecedor', async () => {
    const { enviador, inscricoes } = await cenario('http://127.0.0.1:9', ['celular']);
    const [inscricao] = inscricoes;
    assert.ok(inscricao);
    const resultado = await enviador.enviar(inscricao, MENSAGEM);
    assert.deepEqual(resultado, { ok: false, erro: { codigo: 'falha_do_fornecedor', situacao: 0 } });
  });
});

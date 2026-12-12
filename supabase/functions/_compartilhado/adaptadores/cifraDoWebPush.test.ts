import assert from 'node:assert/strict';
import {
  assinaturaVapid,
  cifrarParaWebPush,
  deBase64Url,
  importarChavePrivada,
  paraBase64Url,
} from './cifraDoWebPush.ts';

const RFC8291 = {
  segredo: 'BTBZMqHH6r4Tts7J_aSIgg',
  publicaDoAparelho: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  privadaDoServidor: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  publicaDoServidor: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  sal: 'DGv6ra1nlYgDCS1FRnbzlw',
  conteudo: 'When I grow up, I want to be a watermelon',
  corpo:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

function bytesDe(texto: string): Uint8Array {
  return new TextEncoder().encode(texto);
}

async function parGerado() {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
  const publica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  return { publica: paraBase64Url(publica), privada: jwk.d ?? '', chaveDeVerificar: par.publicKey };
}

Deno.test('D5 · D-1000 · cifra do Web Push (RFC 8291) e assinatura VAPID (RFC 8292)', async (t) => {
  await t.step('reproduz byte a byte o exemplo do RFC 8291', async () => {
    const publicaDoServidor = deBase64Url(RFC8291.publicaDoServidor);
    const corpo = await cifrarParaWebPush({
      chavePublicaDoAparelho: deBase64Url(RFC8291.publicaDoAparelho),
      segredoDoAparelho: deBase64Url(RFC8291.segredo),
      conteudo: bytesDe(RFC8291.conteudo),
      sal: deBase64Url(RFC8291.sal),
      parDoServidor: {
        privada: await importarChavePrivada(RFC8291.privadaDoServidor, publicaDoServidor, 'ECDH'),
        publica: publicaDoServidor,
      },
    });
    assert.equal(paraBase64Url(corpo), RFC8291.corpo);
  });

  await t.step('sem sal e par informados, cada envio sai diferente e com o cabeçalho de 86 bytes', async () => {
    const pedido = {
      chavePublicaDoAparelho: deBase64Url(RFC8291.publicaDoAparelho),
      segredoDoAparelho: deBase64Url(RFC8291.segredo),
      conteudo: bytesDe(RFC8291.conteudo),
    };
    const primeiro = await cifrarParaWebPush(pedido);
    const segundo = await cifrarParaWebPush(pedido);
    assert.notEqual(paraBase64Url(primeiro), paraBase64Url(segundo));
    assert.equal(primeiro.length, 86 + RFC8291.conteudo.length + 1 + 16);
    assert.equal(primeiro[20], 65);
  });

  await t.step('recusa segredo do aparelho com tamanho errado', async () => {
    await assert.rejects(
      cifrarParaWebPush({
        chavePublicaDoAparelho: deBase64Url(RFC8291.publicaDoAparelho),
        segredoDoAparelho: new Uint8Array(8),
        conteudo: bytesDe('x'),
      }),
    );
  });

  await t.step('o token VAPID é ES256 válido para a origem do serviço de push', async () => {
    const chaves = await parGerado();
    const cabecalho = await assinaturaVapid({
      chaves: { publica: chaves.publica, privada: chaves.privada },
      audiencia: 'https://push.exemplo.net',
      contato: 'mailto:avisos@central.teste',
      expiraEmSegundos: 1_800_000_000,
    });
    const casado = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(cabecalho);
    assert.ok(casado);
    const [, topo, corpo, assinatura, chave] = casado;
    assert.equal(chave, chaves.publica);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(deBase64Url(topo ?? ''))), { typ: 'JWT', alg: 'ES256' });
    assert.deepEqual(JSON.parse(new TextDecoder().decode(deBase64Url(corpo ?? ''))), {
      aud: 'https://push.exemplo.net',
      exp: 1_800_000_000,
      sub: 'mailto:avisos@central.teste',
    });
    const valida = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      chaves.chaveDeVerificar,
      deBase64Url(assinatura ?? ''),
      bytesDe(`${topo ?? ''}.${corpo ?? ''}`),
    );
    assert.equal(valida, true);
  });

  await t.step('recusa chave pública que não é um ponto P-256 sem compressão', async () => {
    await assert.rejects(importarChavePrivada(RFC8291.privadaDoServidor, new Uint8Array(65), 'ECDH'));
  });
});

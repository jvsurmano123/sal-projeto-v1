import assert from 'node:assert/strict';
import { criarEnviadorDeEmailEmMemoria } from '@central/aplicacao/testes/enviadorDeEmailEmMemoria.ts';
import { criarEnvioDoConvite, lerUrlDaCentral } from './envioDoConvite.ts';

const comVariavel = (valor: string | undefined) => (nome: string) => (nome === 'URL_DA_CENTRAL' ? valor : undefined);

Deno.test('B1 · A8 · o link do convite usa a URL da Central configurada no servidor', async (t) => {
  await t.step('aceita https e localhost, e tira a barra do fim', () => {
    assert.equal(lerUrlDaCentral(comVariavel('https://central.maxima.test/')), 'https://central.maxima.test');
    assert.equal(lerUrlDaCentral(comVariavel(' http://localhost:5173 ')), 'http://localhost:5173');
  });

  await t.step('sem a variável, ou com URL insegura, não há link e o e-mail não sai', () => {
    for (const valor of [undefined, '', 'nada', 'http://central.maxima.test', 'https://x.test/?a=1', 'javascript:x']) {
      assert.equal(lerUrlDaCentral(comVariavel(valor)), null);
    }
  });

  await t.step('monta o link /convite/<token> da T-005 e envia pelo enviador', async () => {
    const enviador = criarEnviadorDeEmailEmMemoria();
    const envio = criarEnvioDoConvite('https://central.maxima.test', enviador);
    assert.equal(envio.linkDoConvite('AbC_-1'), 'https://central.maxima.test/convite/AbC_-1');
    assert.equal(criarEnvioDoConvite(null, enviador).linkDoConvite('AbC'), null);
    const enviado = await envio.enviar({
      para: 'nova@maxima.test',
      quemConvidou: 'Diretoria',
      papel: 'consultor',
      link: 'https://central.maxima.test/convite/AbC_-1',
      expiraEm: '2026-12-19T12:00:00.000Z',
    });
    assert.deepEqual(enviado, { enviado: true });
    assert.equal(enviador.enviados.length, 1);
  });
});

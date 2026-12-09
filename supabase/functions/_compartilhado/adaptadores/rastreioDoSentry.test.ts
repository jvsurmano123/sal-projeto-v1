import assert from 'node:assert/strict';
import type { ErrorEvent } from '@sentry/deno';
import { criarRastreioDoSentry, limparEventoDeErro } from './rastreioDoSentry.ts';

Deno.test('ENG-152 · D-1000 · sem SENTRY_DSN o rastreio é nulo e o SDK não carrega', async () => {
  let carregou = false;
  const carregarSdk = () => {
    carregou = true;
    return Promise.reject(new Error('o SDK não deveria carregar sem DSN'));
  };

  const rastreio = criarRastreioDoSentry({ ambiente: 'homologacao', versao: '4ff4d98', carregarSdk });

  assert.equal(await rastreio.capturar(new Error('falhou ao atender')), undefined);
  assert.equal(carregou, false);
});

Deno.test('ENG-151 · o beforeSend não deixa sair e-mail, nome nem corpo de requisição', () => {
  const evento: ErrorEvent = {
    event_id: 'evento-1',
    type: undefined,
    user: { id: 'usuario-1', email: 'pessoa@fazenda.test', username: 'Fulano de Tal', ip_address: '10.0.0.1' },
    request: {
      url: 'https://projeto.supabase.co/functions/v1/lancar',
      method: 'POST',
      data: { nome: 'Fulano de Tal', email: 'pessoa@fazenda.test' },
      cookies: { sessao: 'segredo' },
      headers: { authorization: 'Bearer segredo' },
    },
  };

  const limpo = limparEventoDeErro(evento);

  assert.deepEqual(limpo.user, { id: 'usuario-1' });
  assert.deepEqual(limpo.request, { url: evento.request?.url, method: 'POST' });
  const texto = JSON.stringify(limpo);
  assert.equal(texto.includes('pessoa@fazenda.test'), false);
  assert.equal(texto.includes('Fulano'), false);
  assert.equal(texto.includes('segredo'), false);
});

Deno.test('ENG-151 · evento sem usuário e sem requisição continua sem esses campos', () => {
  const evento: ErrorEvent = { event_id: 'evento-2', type: undefined, message: 'falha sem dados pessoais' };
  const limpo = limparEventoDeErro(evento);

  assert.equal(limpo.user, undefined);
  assert.equal(limpo.request, undefined);
  assert.equal(limpo.message, 'falha sem dados pessoais');
});

Deno.test('ENG-151 · não deixa sair código de convite nem token de recuperação de senha', () => {
  const urlDoConvite =
    'https://central.maxima.test/convite/ABC123?x=1#access_token=token-de-acesso&refresh_token=token-de-renovacao';
  const evento: ErrorEvent = {
    event_id: 'evento-3',
    type: undefined,
    request: { url: urlDoConvite, method: 'GET', query_string: 'x=1' },
    breadcrumbs: [
      {
        category: 'navigation',
        message: 'navegou para o convite',
        data: {
          from: urlDoConvite,
          to: 'https://central.maxima.test/entrar/nova-senha?code=abc#access_token=token-de-acesso',
        },
      },
      { category: 'console', message: 'pessoa@fazenda.test falhou' },
    ],
  };

  const limpo = limparEventoDeErro(evento);

  assert.deepEqual(limpo.request, { url: 'https://central.maxima.test/convite/[codigo]', method: 'GET' });
  assert.deepEqual(limpo.breadcrumbs, [
    {
      category: 'navigation',
      data: {
        from: 'https://central.maxima.test/convite/[codigo]',
        to: 'https://central.maxima.test/entrar/nova-senha',
      },
    },
  ]);
  const texto = JSON.stringify(limpo);
  for (const segredo of ['ABC123', 'access_token', 'refresh_token', 'pessoa@fazenda.test']) {
    assert.equal(texto.includes(segredo), false);
  }
});

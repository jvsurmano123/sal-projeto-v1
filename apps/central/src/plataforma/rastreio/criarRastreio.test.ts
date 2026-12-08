import { describe, expect, it, vi } from 'vitest';
import type { ErrorEvent } from '@sentry/react';
import { criarRastreio } from './criarRastreio.ts';
import { limparEventoDeErro } from './rastreadorSentry.ts';

describe('ENG-152 · D-1000 · sem DSN o rastreio é nulo e o SDK não é carregado', () => {
  it('usa o adaptador nulo sem chamar o carregador do Sentry', async () => {
    const carregarSdk = vi.fn(() => Promise.reject(new Error('o SDK não deveria carregar sem DSN')));

    const rastreio = criarRastreio({ ambiente: 'homologacao', versao: '4ff4d98', carregarSdk });

    await expect(rastreio.capturar(new Error('falhou ao abrir a tela'))).resolves.toBeUndefined();
    expect(carregarSdk).not.toHaveBeenCalled();
  });
});

describe('ENG-151 · o beforeSend não deixa sair e-mail, nome nem corpo de requisição', () => {
  it('mantém só o id do usuário e a url e o método da requisição', () => {
    const evento: ErrorEvent = {
      event_id: 'evento-1',
      type: undefined,
      user: { id: 'usuario-1', email: 'pessoa@fazenda.test', username: 'Fulano de Tal', ip_address: '10.0.0.1' },
      request: {
        url: 'https://central.maxima.test/fazendas/0190f3a2/lotacao',
        method: 'POST',
        data: { nome: 'Fulano de Tal', email: 'pessoa@fazenda.test' },
        cookies: { sessao: 'segredo' },
        headers: { authorization: 'Bearer segredo' },
      },
    };

    const limpo = limparEventoDeErro(evento);

    expect(limpo.user).toEqual({ id: 'usuario-1' });
    expect(limpo.request).toEqual({ url: evento.request?.url, method: 'POST' });
    expect(JSON.stringify(limpo)).not.toContain('pessoa@fazenda.test');
    expect(JSON.stringify(limpo)).not.toContain('Fulano');
    expect(JSON.stringify(limpo)).not.toContain('segredo');
  });

  it('evento sem usuário e sem requisição continua sem esses campos', () => {
    const evento: ErrorEvent = { event_id: 'evento-2', type: undefined, message: 'falha sem dados pessoais' };
    const limpo = limparEventoDeErro(evento);

    expect(limpo.user).toBeUndefined();
    expect(limpo.request).toBeUndefined();
    expect(limpo.message).toBe('falha sem dados pessoais');
  });
});

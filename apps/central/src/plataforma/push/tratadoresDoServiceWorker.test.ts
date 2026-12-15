import { describe, expect, it, vi } from 'vitest';
import {
  abrirDestinoDaNotificacao,
  mostrarNotificacaoDoPush,
  type ClientesDoServiceWorker,
  type JanelaDoApp,
  type OpcoesDaNotificacao,
} from './tratadoresDoServiceWorker.ts';

const ORIGEM = 'https://central.maxima.test';

function registro() {
  const mostradas: Array<{ titulo: string; opcoes: OpcoesDaNotificacao }> = [];
  return {
    mostradas,
    showNotification: (titulo: string, opcoes: OpcoesDaNotificacao) => {
      mostradas.push({ titulo, opcoes });
      return Promise.resolve();
    },
  };
}

function carga(valor: unknown) {
  return { json: () => valor };
}

function clientes(janelas: ReadonlyArray<JanelaDoApp>) {
  const abertas: string[] = [];
  const servico: ClientesDoServiceWorker = {
    matchAll: () => Promise.resolve(janelas),
    openWindow: (url) => {
      abertas.push(url);
      return Promise.resolve(null);
    },
  };
  return { abertas, servico };
}

describe('D5 · service worker do push', () => {
  it('o push mostra a notificação com título, texto, etiqueta e destino', async () => {
    const alvo = registro();

    await mostrarNotificacaoDoPush(
      alvo,
      carga({ titulo: 'Mortalidade', texto: '6 mortes', destino: '/alertas', etiqueta: 'aviso:alerta' }),
    );

    expect(alvo.mostradas).toEqual([
      { titulo: 'Mortalidade', opcoes: { body: '6 mortes', tag: 'aviso:alerta', data: { destino: '/alertas' } } },
    ]);
  });

  it('payload inválido mostra Central Máxima e abre o início', async () => {
    const alvo = registro();

    await mostrarNotificacaoDoPush(alvo, {
      json: () => {
        throw new SyntaxError('não é json');
      },
    });
    await mostrarNotificacaoDoPush(alvo, null);

    expect(alvo.mostradas.map(({ titulo, opcoes }) => [titulo, opcoes.data.destino, opcoes.tag])).toEqual([
      ['Central Máxima', '/', undefined],
      ['Central Máxima', '/', undefined],
    ]);
  });

  it('destino de fora da Central vira o início', async () => {
    const alvo = registro();

    await mostrarNotificacaoDoPush(alvo, carga({ titulo: 'Oi', destino: 'https://golpe.test/x' }));
    await mostrarNotificacaoDoPush(alvo, carga({ titulo: 'Oi', destino: '//golpe.test' }));

    expect(alvo.mostradas.map(({ opcoes }) => opcoes.data.destino)).toEqual(['/', '/']);
  });

  it('o clique fecha a notificação e leva a janela aberta ao destino', async () => {
    const navegar = vi.fn(() => Promise.resolve(null));
    const focar = vi.fn(() => Promise.resolve(null));
    const fechar = vi.fn();
    const { abertas, servico } = clientes([
      { url: 'https://outro.test/', navigate: vi.fn(), focus: vi.fn() },
      { url: `${ORIGEM}/meu-dia`, navigate: navegar, focus: focar },
    ]);

    await abrirDestinoDaNotificacao({ data: { destino: '/alertas' }, close: fechar }, servico, ORIGEM);

    expect(fechar).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(`${ORIGEM}/alertas`);
    expect(focar).toHaveBeenCalledOnce();
    expect(abertas).toEqual([]);
  });

  it('sem janela aberta, o clique abre uma nova no destino', async () => {
    const { abertas, servico } = clientes([]);

    await abrirDestinoDaNotificacao({ data: { destino: '/fazenda/f1/notificacoes' }, close: vi.fn() }, servico, ORIGEM);

    expect(abertas).toEqual([`${ORIGEM}/fazenda/f1/notificacoes`]);
  });

  it('destino com tab ou quebra de linha não leva a outro site', async () => {
    const { abertas, servico } = clientes([]);

    await abrirDestinoDaNotificacao({ data: { destino: '/\t/golpe.test/x' }, close: vi.fn() }, servico, ORIGEM);
    await abrirDestinoDaNotificacao({ data: { destino: '/\n/golpe.test/x' }, close: vi.fn() }, servico, ORIGEM);

    expect(abertas).toEqual([`${ORIGEM}/`, `${ORIGEM}/`]);
  });

  it('notificação sem destino abre o início', async () => {
    const { abertas, servico } = clientes([]);

    await abrirDestinoDaNotificacao({ data: null, close: vi.fn() }, servico, ORIGEM);

    expect(abertas).toEqual([`${ORIGEM}/`]);
  });
});

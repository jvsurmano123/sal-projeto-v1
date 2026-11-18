/**
 * Eventos REAIS da window/document ligando a outbox (`ligarOutbox`).
 *
 * Aqui nada de `addEventListener` falso: a outbox de teste recebe `window` e
 * `document` do jsdom como `janela`/`documento`, e os testes disparam
 * `app:sessao-pronta`, `online` e `visibilitychange` DE VERDADE, afirmando o
 * EFEITO (o executor enviou o item e a fila esvaziou), não só a emissão.
 * Se alguém tirar o `addEventListener` de `ligar.ts`, estes testes quebram.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetIdbStore } from '../setup';
import { espiarListeners, type EspiaDeListeners } from '../helpers/listeners';
import { EVENTO_SESSAO_PRONTA } from '@/lib/sessaoPronta';
import type { Outbox } from '@/lib/outbox/processador';
import type { Executor, ItemOutbox } from '@/lib/outbox/tipos';
import { montarOutboxDeTeste, type AmbienteDeTeste } from './outboxDeTeste';

// A outbox "do app" é a de teste (com janela/documento reais), apontada pelo ref.
const ref = vi.hoisted(() => ({ outbox: null as unknown as Outbox }));

vi.mock('@/lib/outbox', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/outbox')>();
  return {
    ...original,
    obterOutbox: () => ref.outbox,
    processarAgora: () => ref.outbox.processarAgora(),
    iniciarOutbox: () => ref.outbox.iniciar(),
    registrarExecutores: vi.fn(),
    registrarMigradores: vi.fn(),
  };
});

import { ligarOutbox } from '@/lib/outbox/ligar';

async function esperarAte(cond: () => boolean, vezes = 200) {
  for (let i = 0; i < vezes && !cond(); i++) await new Promise<void>((r) => setTimeout(r, 5));
  expect(cond()).toBe(true);
}

/** Dá tempo de qualquer processamento indevido acontecer antes de afirmar "nada rodou". */
const esperarUmPouco = () => new Promise<void>((r) => setTimeout(r, 60));

function definirVisibilidade(estado: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: estado, configurable: true });
}

describe('ligarOutbox com eventos reais da window', () => {
  let envios: string[];
  let ambiente: AmbienteDeTeste;
  let outbox: Outbox;
  let espia: EspiaDeListeners;
  let desligar: (() => void) | null;

  const executor: Executor = {
    tipo: 'abastecimento',
    rotulo: 'Abastecimento',
    descrever: () => 'abastecimento',
    async executar(_p: unknown, item: ItemOutbox) {
      envios.push(item.id);
    },
  };

  beforeEach(async () => {
    resetIdbStore();
    envios = [];
    desligar = null;
    definirVisibilidade('visible');
    espia = espiarListeners(); // antes de montar: enxerga tudo o que a outbox registrar
    const montada = montarOutboxDeTeste({
      executores: [executor],
      janela: window,
      documento: document,
    });
    outbox = montada.outbox;
    ambiente = montada.ambiente;
    ref.outbox = outbox;
    ambiente.internet = false; // começa sem rede: o item fica parado
    desligar = ligarOutbox();
    await outbox.pronto();
    await outbox.enfileirar('abastecimento', { n: 1 });
    await esperarUmPouco();
    expect(envios).toHaveLength(0);
    expect(await outbox.contarPendencias()).toMatchObject({ aguardando: 1 });
  });

  afterEach(() => {
    desligar?.();
    espia.limpar(); // rede de segurança contra vazamento entre testes
    definirVisibilidade('visible');
  });

  it('app:sessao-pronta acorda a outbox: o item parado é enviado e a fila esvazia', async () => {
    ambiente.internet = true; // a rede voltou, mas ninguém avisou a outbox
    await esperarUmPouco();
    expect(envios).toHaveLength(0); // sem evento, nada acontece sozinho

    window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_PRONTA));

    await esperarAte(() => envios.length === 1);
    expect(await outbox.listarPendencias()).toHaveLength(0);
  });

  it('online retoma o processamento', async () => {
    ambiente.internet = true;
    window.dispatchEvent(new Event('online'));

    await esperarAte(() => envios.length === 1);
    expect(await outbox.listarPendencias()).toHaveLength(0);
  });

  it('visibilitychange "hidden" não processa; voltar a "visible" retoma', async () => {
    ambiente.internet = true;
    definirVisibilidade('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await esperarUmPouco();
    expect(envios).toHaveLength(0);

    definirVisibilidade('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await esperarAte(() => envios.length === 1);
  });

  it('o desligar de ligarOutbox remove os listeners: depois dele os eventos não fazem nada', async () => {
    expect([...new Set(espia.pendentes())].sort()).toEqual([
      'document:visibilitychange',
      'window:app:sessao-pronta',
      'window:online',
    ]);

    desligar!();
    desligar = null;
    expect(espia.pendentes()).toEqual([]);

    ambiente.internet = true;
    window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_PRONTA));
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
    await esperarUmPouco();
    expect(envios).toHaveLength(0);
    expect(await outbox.listarPendencias()).toHaveLength(1);
  });
});

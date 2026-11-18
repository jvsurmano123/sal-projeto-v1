/**
 * Contabiliza os listeners REAIS registrados em `window`/`document` durante um
 * teste (chamando o original, nada é substituído por no-op). Serve para:
 *  - afirmar que o cleanup removeu tudo o que o código registrou;
 *  - limpar vazamentos para não contaminar o teste seguinte (o jsdom reaproveita
 *    a mesma `window` entre os testes do arquivo).
 */
import { vi } from 'vitest';

type Ouvinte = EventListenerOrEventListenerObject;
interface Registro {
  alvo: string;
  tipo: string;
  fn: Ouvinte;
  opcoes?: boolean | AddEventListenerOptions;
}

export interface EspiaDeListeners {
  /** Listeners registrados e ainda não removidos, como "window:online". */
  pendentes(): string[];
  /** Remove à força o que sobrou (rede de segurança) e restaura os spies. */
  limpar(): void;
}

export function espiarListeners(): EspiaDeListeners {
  const registros: Registro[] = [];
  const alvos: Array<[string, EventTarget]> = [
    ['window', window],
    ['document', document],
  ];
  const restaurar: Array<() => void> = [];

  for (const [nome, alvo] of alvos) {
    const adicionar = alvo.addEventListener.bind(alvo);
    const remover = alvo.removeEventListener.bind(alvo);
    const spyAdd = vi.spyOn(alvo, 'addEventListener').mockImplementation((tipo, fn, opcoes) => {
      if (fn) registros.push({ alvo: nome, tipo, fn, opcoes });
      adicionar(tipo, fn, opcoes);
    });
    const spyRem = vi.spyOn(alvo, 'removeEventListener').mockImplementation((tipo, fn, opcoes) => {
      const i = registros.findIndex((r) => r.alvo === nome && r.tipo === tipo && r.fn === fn);
      if (i >= 0) registros.splice(i, 1);
      remover(tipo, fn, opcoes);
    });
    restaurar.push(() => {
      spyAdd.mockRestore();
      spyRem.mockRestore();
    });
  }

  return {
    pendentes: () => registros.map((r) => `${r.alvo}:${r.tipo}`),
    limpar() {
      restaurar.forEach((f) => f());
      for (const r of registros.splice(0)) {
        const alvo = r.alvo === 'window' ? window : document;
        alvo.removeEventListener(r.tipo, r.fn, r.opcoes);
      }
    },
  };
}

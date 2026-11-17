/**
 * Trava entre abas: só uma aba processa a fila por vez.
 *
 * No navegador usa `navigator.locks` com `ifAvailable`: se outra aba já está
 * processando, esta simplesmente não processa (a outra cuida). Onde não há
 * `navigator.locks` (jsdom, navegadores antigos) usa uma trava em memória por
 * nome, que duas instâncias podem compartilhar (simula duas abas nos testes).
 */
export interface TravaOutbox {
  /** Roda `fn` se a trava estiver livre. Devolve `false` se não obteve a trava. */
  tentar(fn: () => Promise<void>): Promise<boolean>;
}

/** Registro de travas em memória (nome → ocupada). */
export type RegistroDeTravas = Set<string>;

const travasDoProcesso: RegistroDeTravas = new Set();

export function criarTravaMemoria(
  nome = 'outbox',
  registro: RegistroDeTravas = travasDoProcesso,
): TravaOutbox {
  return {
    async tentar(fn) {
      if (registro.has(nome)) return false;
      registro.add(nome);
      try {
        await fn();
      } finally {
        registro.delete(nome);
      }
      return true;
    },
  };
}

interface GerenciadorDeTravas {
  request(
    nome: string,
    opcoes: { ifAvailable: boolean },
    fn: (lock: unknown) => Promise<unknown>,
  ): Promise<unknown>;
}

export function criarTravaNavegador(
  nome = 'outbox',
  reserva: TravaOutbox = criarTravaMemoria(nome),
): TravaOutbox {
  const locks =
    typeof navigator !== 'undefined'
      ? ((navigator as unknown as { locks?: GerenciadorDeTravas }).locks ?? null)
      : null;
  if (!locks) return reserva;
  return {
    async tentar(fn) {
      let obtida = false;
      await locks.request(nome, { ifAvailable: true }, async (lock) => {
        if (!lock) return;
        obtida = true;
        await fn();
      });
      return obtida;
    },
  };
}

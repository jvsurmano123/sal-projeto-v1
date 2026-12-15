import { describe, expect, it, vi } from 'vitest';
import type { AvisoNoAparelho } from '../../funcionalidades/acesso/portas.ts';
import {
  CHAVE_DAS_PENDENCIAS_DO_PUSH,
  criarPendenciasDoPush,
  vigiarASessaoDoPush,
  type SessaoObservada,
} from './avisoNoAparelhoDoNavegador.ts';

function armazenamento(): Storage {
  const valores = new Map<string, string>();
  return {
    get length() {
      return valores.size;
    },
    clear: () => {
      valores.clear();
    },
    getItem: (chave) => valores.get(chave) ?? null,
    key: (posicao) => [...valores.keys()][posicao] ?? null,
    removeItem: (chave) => {
      valores.delete(chave);
    },
    setItem: (chave, valor) => {
      valores.set(chave, valor);
    },
  };
}

function aviso(): AvisoNoAparelho & {
  readonly esquecerAoSair: ReturnType<typeof vi.fn>;
  readonly retomarPendencias: ReturnType<typeof vi.fn>;
} {
  return {
    ler: () => Promise.resolve('desligado'),
    ligar: () => Promise.resolve({ ok: true, valor: 'ligado' }),
    desligar: () => Promise.resolve({ ok: true, valor: 'desligado' }),
    esquecerAoSair: vi.fn(() => Promise.resolve()),
    retomarPendencias: vi.fn(() => Promise.resolve()),
  };
}

function clienteComEventos() {
  let ouvinte: (evento: string) => void = () => undefined;
  const cancelar = vi.fn();
  const cliente: SessaoObservada = {
    onAuthStateChange: (aoMudar) => {
      ouvinte = aoMudar;
      return { data: { subscription: { unsubscribe: cancelar } } };
    },
  };
  return {
    cliente,
    cancelar,
    emitir: (evento: string) => {
      ouvinte(evento);
    },
  };
}

describe('D5 · D-956 · o aviso do aparelho acompanha a sessão', () => {
  it('quando a sessão termina sozinha, esquece a inscrição deste aparelho', () => {
    const alvo = aviso();
    const { cliente, emitir } = clienteComEventos();
    vigiarASessaoDoPush(cliente, alvo);

    emitir('SIGNED_OUT');

    expect(alvo.esquecerAoSair).toHaveBeenCalledOnce();
  });

  it('na próxima sessão, tenta de novo apagar o que ficou pendente', () => {
    const alvo = aviso();
    const { cliente, emitir, cancelar } = clienteComEventos();
    const parar = vigiarASessaoDoPush(cliente, alvo);

    emitir('INITIAL_SESSION');
    emitir('SIGNED_IN');
    emitir('TOKEN_REFRESHED');
    parar();

    expect(alvo.retomarPendencias).toHaveBeenCalledTimes(2);
    expect(alvo.esquecerAoSair).not.toHaveBeenCalled();
    expect(cancelar).toHaveBeenCalledOnce();
  });

  it('guarda e lê as pendências no armazenamento do aparelho', () => {
    const local = armazenamento();
    const pendencias = criarPendenciasDoPush(local);

    pendencias.guardar(['https://push.teste/1']);
    expect(pendencias.ler()).toEqual(['https://push.teste/1']);

    pendencias.guardar([]);
    expect(local.getItem(CHAVE_DAS_PENDENCIAS_DO_PUSH)).toBeNull();

    local.setItem(CHAVE_DAS_PENDENCIAS_DO_PUSH, 'não é json');
    expect(pendencias.ler()).toEqual([]);
  });
});

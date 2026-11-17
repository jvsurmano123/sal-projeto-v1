import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// =============================================================================
// Atualização do PWA (registerType 'prompt')
// =============================================================================
// O toast "Nova versão disponível" só aparece sem pendências de envio, uma vez,
// e o clique reavalia as pendências antes de chamar updateSW(true).

const { toastMock } = vi.hoisted(() => {
  const toastMock = Object.assign(vi.fn(), { warning: vi.fn(), dismiss: vi.fn() });
  return { toastMock };
});
vi.mock('sonner', () => ({ toast: toastMock }));

import {
  agendarVerificacaoDeUpdate,
  criarControleAtualizacaoPwa,
  EVENTO_DADOS_SINCRONIZADOS,
  type ControleAtualizacaoPwa,
} from '../lib/atualizacaoPwa';
import { podeAtualizar } from '../lib/podeAtualizar';
import { set as gravarIdb, clear as limparIdb } from 'idb-keyval';

// O setup.ts troca add/removeEventListener/dispatchEvent da window por mocks
// que não entregam eventos. Aqui os eventos precisam funcionar de verdade.
const alvoDeEventos = new EventTarget();
vi.stubGlobal('addEventListener', alvoDeEventos.addEventListener.bind(alvoDeEventos));
vi.stubGlobal('removeEventListener', alvoDeEventos.removeEventListener.bind(alvoDeEventos));
vi.stubGlobal('dispatchEvent', alvoDeEventos.dispatchEvent.bind(alvoDeEventos));

/** Espera as promessas pendentes (podeAtualizar é assíncrono). */
const esvaziarPromessas = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Atualização do PWA', () => {
  let pendentes: number;
  let updateSW: ReturnType<typeof vi.fn>;
  let controle: ControleAtualizacaoPwa;

  beforeEach(() => {
    toastMock.mockClear();
    toastMock.warning.mockClear();
    toastMock.dismiss.mockClear();
    pendentes = 0;
    updateSW = vi.fn(() => Promise.resolve());
    controle = criarControleAtualizacaoPwa({
      updateSW,
      podeAtualizar: async () => pendentes === 0,
      intervaloReavaliacaoMs: 20,
    });
  });

  afterEach(() => {
    controle.encerrar();
  });

  const acaoDoToast = () => {
    const opcoes = toastMock.mock.calls[0][1];
    return opcoes.action as { label: string; onClick: () => void };
  };

  it('sem pendências: mostra 1 toast "Nova versão disponível" com ação "Atualizar"', async () => {
    controle.novaVersaoDisponivel();
    await esvaziarPromessas();
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][0]).toBe('Nova versão disponível');
    expect(acaoDoToast().label).toBe('Atualizar');
  });

  it('com pendências: não mostra o toast', async () => {
    pendentes = 3;
    controle.novaVersaoDisponivel();
    await esvaziarPromessas();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('fila zera (app:data-synced): mostra 1 toast, sem repetir', async () => {
    pendentes = 2;
    controle.novaVersaoDisponivel();
    await esvaziarPromessas();
    expect(toastMock).not.toHaveBeenCalled();

    pendentes = 0;
    window.dispatchEvent(new CustomEvent(EVENTO_DADOS_SINCRONIZADOS));
    await esvaziarPromessas();
    expect(toastMock).toHaveBeenCalledTimes(1);

    // Mais eventos e ciclos da reavaliação periódica não repetem o toast.
    window.dispatchEvent(new CustomEvent(EVENTO_DADOS_SINCRONIZADOS));
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(toastMock).toHaveBeenCalledTimes(1);
  });

  it('reavalia periodicamente enquanto há versão esperando', async () => {
    pendentes = 1;
    controle.novaVersaoDisponivel();
    await esvaziarPromessas();
    expect(toastMock).not.toHaveBeenCalled();

    pendentes = 0;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(toastMock).toHaveBeenCalledTimes(1);
  });

  it('sem versão nova esperando, app:data-synced não mostra nada', async () => {
    window.dispatchEvent(new CustomEvent(EVENTO_DADOS_SINCRONIZADOS));
    await esvaziarPromessas();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('clique em "Atualizar" chama updateSW(true)', async () => {
    controle.novaVersaoDisponivel();
    await esvaziarPromessas();
    acaoDoToast().onClick();
    await esvaziarPromessas();
    expect(updateSW).toHaveBeenCalledWith(true);
  });

  it('clique com pendências novas: avisa e não atualiza', async () => {
    controle.novaVersaoDisponivel();
    await esvaziarPromessas();
    pendentes = 1;
    acaoDoToast().onClick();
    await esvaziarPromessas();
    expect(updateSW).not.toHaveBeenCalled();
    expect(toastMock.warning).toHaveBeenCalledWith(
      'Envie os registros pendentes antes de atualizar',
      expect.anything(),
    );

    // Quando a fila esvaziar, a oferta volta.
    pendentes = 0;
    window.dispatchEvent(new CustomEvent(EVENTO_DADOS_SINCRONIZADOS));
    await esvaziarPromessas();
    expect(toastMock).toHaveBeenCalledTimes(2);
  });
});

describe('agendarVerificacaoDeUpdate', () => {
  it('usa registration.update() (não updateSW, que pularia a espera)', async () => {
    const update = vi.fn(() => Promise.resolve());
    const timer = agendarVerificacaoDeUpdate({ update } as unknown as ServiceWorkerRegistration, 10);
    await new Promise((resolve) => setTimeout(resolve, 35));
    if (timer) clearInterval(timer);
    expect(update).toHaveBeenCalled();
  });

  it('sem registro não agenda nada', () => {
    expect(agendarVerificacaoDeUpdate(undefined)).toBeNull();
  });
});

describe('podeAtualizar', () => {
  beforeEach(async () => {
    await limparIdb();
    localStorage.clear();
  });

  it('true sem nada nas filas', async () => {
    expect(await podeAtualizar()).toBe(true);
  });

  it('false com registro na fila do IndexedDB', async () => {
    await gravarIdb('pending_distributions_queue', [{ id: 'x' }]);
    expect(await podeAtualizar()).toBe(false);
  });

  it('falhas recusadas pelo servidor não travam a atualização', async () => {
    await gravarIdb('pending_distributions_falhas', [{ id: 'y' }]);
    expect(await podeAtualizar()).toBe(true);
  });
});

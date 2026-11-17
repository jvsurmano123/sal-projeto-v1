import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  __reiniciarAtualizacaoPwa,
  agendarVerificacoes,
  aplicarAtualizacao,
  atualizacaoDisponivel,
  definirAplicador,
  marcarAtualizacaoDisponivel,
  INTERVALO_VERIFICACAO_MS,
  INTERVALO_MINIMO_ENTRE_VERIFICACOES_MS,
  ESPERA_MAXIMA_TROCA_MS,
} from '@/lib/atualizacaoPwa';
import PWAUpdateToast, { INTERVALO_REAVALIACAO_PENDENCIAS_MS } from '@/components/PWAUpdateToast';

const { podeAtualizarMock, toastWarningMock } = vi.hoisted(() => ({
  podeAtualizarMock: vi.fn(),
  toastWarningMock: vi.fn(),
}));
vi.mock('@/lib/podeAtualizar', () => ({ podeAtualizar: podeAtualizarMock }));
vi.mock('sonner', () => ({ toast: { warning: toastWarningMock } }));

const raiz = resolve(__dirname, '../..');

describe('configuração do PWA', () => {
  it('usa registerType prompt (a versão nova espera o usuário)', () => {
    const config = readFileSync(resolve(raiz, 'vite.config.ts'), 'utf8');
    expect(config).toMatch(/registerType:\s*'prompt'/);
    expect(config).not.toMatch(/registerType:\s*'autoUpdate'/);
  });

  it('main.tsx não chama updateSW() para verificar (isso forçaria a troca e recarregaria)', () => {
    const main = readFileSync(resolve(raiz, 'src/main.tsx'), 'utf8');
    expect(main).not.toMatch(/updateSW\(\)/);
    expect(main).toMatch(/onRegisteredSW/);
    expect(main).toMatch(/agendarVerificacoes/);
  });

  it('o service worker só assume com SKIP_WAITING (não chama skipWaiting no install)', () => {
    const sw = readFileSync(resolve(raiz, 'src/sw.ts'), 'utf8');
    expect(sw).toMatch(/SKIP_WAITING/);
    const install = sw.match(/addEventListener\('install'[\s\S]*?\}\);/);
    if (install) expect(install[0]).not.toMatch(/skipWaiting/);
  });
});

describe('estado da atualização', () => {
  beforeEach(() => __reiniciarAtualizacaoPwa());

  it('começa sem atualização e passa a ter quando o SW novo está esperando', () => {
    expect(atualizacaoDisponivel()).toBe(false);
    marcarAtualizacaoDisponivel();
    expect(atualizacaoDisponivel()).toBe(true);
  });

  it('aplicarAtualizacao chama o updateSW do plugin com recarregar = true', async () => {
    Object.defineProperty(navigator, 'serviceWorker', { value: new EventTarget(), configurable: true });
    const updateSW = vi.fn().mockResolvedValue(undefined);
    definirAplicador(updateSW);
    await aplicarAtualizacao();
    expect(updateSW).toHaveBeenCalledWith(true);
  });

  describe('recarga quando o SW novo assume', () => {
    let reload: ReturnType<typeof vi.fn>;
    let alvo: EventTarget;
    const original = window.location;

    beforeEach(() => {
      vi.useFakeTimers();
      reload = vi.fn();
      Object.defineProperty(window, 'location', { value: { ...original, reload }, configurable: true });
      alvo = new EventTarget();
      Object.defineProperty(navigator, 'serviceWorker', { value: alvo, configurable: true });
    });
    afterEach(() => {
      vi.useRealTimers();
      Object.defineProperty(window, 'location', { value: original, configurable: true });
    });

    it('recarrega uma única vez no controllerchange (mesmo se o plugin também recarregar)', async () => {
      definirAplicador(vi.fn().mockResolvedValue(undefined));
      await aplicarAtualizacao();
      expect(reload).not.toHaveBeenCalled();
      alvo.dispatchEvent(new Event('controllerchange'));
      vi.advanceTimersByTime(ESPERA_MAXIMA_TROCA_MS);
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('recarrega mesmo assim se a troca não acontecer a tempo', async () => {
      definirAplicador(vi.fn().mockResolvedValue(undefined));
      await aplicarAtualizacao();
      vi.advanceTimersByTime(ESPERA_MAXIMA_TROCA_MS - 1);
      expect(reload).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(reload).toHaveBeenCalledTimes(1);
    });
  });
});

describe('verificação de versão nova', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });
  afterEach(() => vi.useRealTimers());

  it('chama registration.update() a cada hora', () => {
    const registro = { update: vi.fn().mockResolvedValue(undefined), installing: null };
    const cancelar = agendarVerificacoes(registro);
    expect(registro.update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(INTERVALO_VERIFICACAO_MS);
    expect(registro.update).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(INTERVALO_VERIFICACAO_MS);
    expect(registro.update).toHaveBeenCalledTimes(2);
    cancelar();
  });

  it('verifica ao voltar para a frente, mas no máximo a cada 5 minutos', () => {
    let agora = 0;
    const registro = { update: vi.fn().mockResolvedValue(undefined), installing: null };
    const cancelar = agendarVerificacoes(registro, () => agora);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });

    agora = 60_000; // 1 min depois: cedo demais
    document.dispatchEvent(new Event('visibilitychange'));
    expect(registro.update).not.toHaveBeenCalled();

    agora = INTERVALO_MINIMO_ENTRE_VERIFICACOES_MS + 1;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(registro.update).toHaveBeenCalledTimes(1);
    cancelar();
  });

  it('não verifica sem internet nem enquanto já baixa uma versão', () => {
    const registro = { update: vi.fn().mockResolvedValue(undefined), installing: null as unknown };
    const cancelar = agendarVerificacoes(registro as never);
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    vi.advanceTimersByTime(INTERVALO_VERIFICACAO_MS);
    expect(registro.update).not.toHaveBeenCalled();

    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    registro.installing = {};
    vi.advanceTimersByTime(INTERVALO_VERIFICACAO_MS);
    expect(registro.update).not.toHaveBeenCalled();
    cancelar();
  });

  it('erro de rede no update não quebra nada', async () => {
    const registro = { update: vi.fn().mockRejectedValue(new Error('offline')), installing: null };
    const cancelar = agendarVerificacoes(registro);
    vi.advanceTimersByTime(INTERVALO_VERIFICACAO_MS);
    await Promise.resolve();
    expect(registro.update).toHaveBeenCalledTimes(1);
    cancelar();
  });
});

describe('<PWAUpdateToast />', () => {
  beforeEach(() => {
    __reiniciarAtualizacaoPwa();
    podeAtualizarMock.mockReset().mockResolvedValue(true);
    toastWarningMock.mockReset();
  });

  it('não aparece sem versão nova', () => {
    render(<PWAUpdateToast />);
    expect(screen.queryByText('Nova versão disponível')).toBeNull();
  });

  it('aparece mesmo se a versão nova chegou antes de montar (ex.: tela de login)', async () => {
    marcarAtualizacaoDisponivel();
    render(<PWAUpdateToast />);
    expect(await screen.findByText('Nova versão disponível')).toBeInTheDocument();
  });

  it('aparece quando a versão nova chega com a tela aberta', async () => {
    render(<PWAUpdateToast />);
    act(() => marcarAtualizacaoDisponivel());
    expect(await screen.findByRole('status')).toHaveTextContent('Nova versão disponível');
  });

  it('com registros esperando envio, só aparece depois que a fila esvazia', async () => {
    vi.useFakeTimers();
    try {
      podeAtualizarMock.mockResolvedValue(false);
      marcarAtualizacaoDisponivel();
      render(<PWAUpdateToast />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.queryByText('Nova versão disponível')).toBeNull();

      podeAtualizarMock.mockResolvedValue(true);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(INTERVALO_REAVALIACAO_PENDENCIAS_MS);
      });
      expect(screen.getByText('Nova versão disponível')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('se surgiu pendência, "Atualizar" avisa e não troca a versão', async () => {
    const updateSW = vi.fn().mockResolvedValue(undefined);
    definirAplicador(updateSW);
    marcarAtualizacaoDisponivel();
    render(<PWAUpdateToast />);
    const botao = await screen.findByRole('button', { name: 'Atualizar' });
    podeAtualizarMock.mockResolvedValue(false);
    await act(async () => {
      fireEvent.click(botao);
    });
    expect(updateSW).not.toHaveBeenCalled();
    expect(toastWarningMock).toHaveBeenCalledWith(
      'Envie os registros pendentes antes de atualizar',
      expect.anything(),
    );
    expect(screen.queryByText('Nova versão disponível')).toBeNull();
  });

  it('"Atualizar" aplica a versão nova', async () => {
    const updateSW = vi.fn().mockResolvedValue(undefined);
    definirAplicador(updateSW);
    marcarAtualizacaoDisponivel();
    render(<PWAUpdateToast />);
    const botao = await screen.findByRole('button', { name: 'Atualizar' });
    await act(async () => {
      fireEvent.click(botao);
    });
    expect(updateSW).toHaveBeenCalledWith(true);
    expect(screen.getByRole('button', { name: 'Atualizando…' })).toBeDisabled();
  });

  it('"Agora não" esconde o aviso sem atualizar', async () => {
    const updateSW = vi.fn();
    definirAplicador(updateSW);
    marcarAtualizacaoDisponivel();
    render(<PWAUpdateToast />);
    fireEvent.click(await screen.findByRole('button', { name: 'Agora não' }));
    expect(screen.queryByText('Nova versão disponível')).toBeNull();
    expect(updateSW).not.toHaveBeenCalled();
  });

  it('usa só tokens do design system (sem cor fixa nem style inline)', () => {
    const fonte = readFileSync(resolve(raiz, 'src/components/PWAUpdateToast.tsx'), 'utf8');
    expect(fonte).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    expect(fonte).not.toMatch(/style=\{\{/);
  });
});

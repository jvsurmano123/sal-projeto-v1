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
  definirRegistro,
  verificarAtualizacao,
  pedirAviso,
  ouvirPedidoDeAviso,
} from '@/lib/atualizacaoPwa';
import PWAUpdateToast, {
  INTERVALO_REAVALIACAO_PENDENCIAS_MS,
  ATRASO_AVISO_FORCADO_MS,
} from '@/components/PWAUpdateToast';
import {
  CHAVE_REGISTRO,
  MAX_DISPENSAS,
  PRAZO_ATUALIZACAO_MS,
  __reiniciarPoliticaAtualizacao,
} from '@/lib/politicaAtualizacao';
import { AtualizacaoDoApp } from '@/components/AtualizacaoDoApp';
import type { SituacaoDaFila } from '@/lib/politicaAtualizacao';

const { lerSituacaoMock, toastWarningMock } = vi.hoisted(() => ({
  lerSituacaoMock: vi.fn<() => Promise<SituacaoDaFila>>(),
  toastWarningMock: vi.fn(),
}));
vi.mock('@/lib/podeAtualizar', () => ({ lerSituacaoDaFila: lerSituacaoMock }));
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

describe('verificação manual (Ajustes)', () => {
  beforeEach(() => {
    __reiniciarAtualizacaoPwa();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('sem registro do service worker: indisponível', async () => {
    expect(await verificarAtualizacao()).toBe('indisponivel');
  });

  it('chama registration.update() (nunca updateSW) e diz que está atualizado', async () => {
    const updateSW = vi.fn();
    definirAplicador(updateSW);
    const registro = { update: vi.fn().mockResolvedValue(undefined), installing: null, waiting: null };
    definirRegistro(registro);
    expect(await verificarAtualizacao()).toBe('atual');
    expect(registro.update).toHaveBeenCalledTimes(1);
    expect(updateSW).not.toHaveBeenCalled();
  });

  it('versão esperando ou já marcada: nova; baixando: baixando', async () => {
    const registro = { update: vi.fn().mockResolvedValue(undefined), installing: null as unknown, waiting: {} as unknown };
    definirRegistro(registro as never);
    expect(await verificarAtualizacao()).toBe('nova');
    registro.waiting = null;
    registro.installing = {};
    expect(await verificarAtualizacao()).toBe('baixando');
  });

  it('offline e erro de rede', async () => {
    const registro = { update: vi.fn().mockRejectedValue(new Error('x')), installing: null, waiting: null };
    definirRegistro(registro);
    expect(await verificarAtualizacao()).toBe('erro');
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    expect(await verificarAtualizacao()).toBe('offline');
  });
});

const fila = (aguardando: number, emEnvio = 0): SituacaoDaFila => ({ tipo: 'contada', aguardando, emEnvio });

describe('<PWAUpdateToast />', () => {
  beforeEach(() => {
    __reiniciarAtualizacaoPwa();
    __reiniciarPoliticaAtualizacao();
    localStorage.clear();
    lerSituacaoMock.mockReset().mockResolvedValue(fila(0));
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

  describe('com registros esperando envio (issue #7)', () => {
    it('AVISA que há versão nova e quando será aplicada, sem oferecer a troca direta', async () => {
      lerSituacaoMock.mockResolvedValue(fila(2));
      marcarAtualizacaoDisponivel();
      render(<PWAUpdateToast />);
      const aviso = await screen.findByRole('status');
      expect(aviso).toHaveTextContent('Nova versão disponível');
      expect(aviso).toHaveTextContent('Será aplicada quando os 2 registros pendentes forem enviados.');
      expect(screen.queryByRole('button', { name: 'Atualizar' })).toBeNull();
    });

    it('singular para 1 registro', async () => {
      lerSituacaoMock.mockResolvedValue(fila(1));
      marcarAtualizacaoDisponivel();
      render(<PWAUpdateToast />);
      expect(await screen.findByText(/quando o registro pendente for enviado/)).toBeInTheDocument();
    });

    it('"Atualizar mesmo assim" pede confirmação antes de trocar', async () => {
      const updateSW = vi.fn().mockResolvedValue(undefined);
      definirAplicador(updateSW);
      lerSituacaoMock.mockResolvedValue(fila(2));
      marcarAtualizacaoDisponivel();
      render(<PWAUpdateToast />);
      fireEvent.click(await screen.findByRole('button', { name: 'Atualizar mesmo assim' }));
      expect(updateSW).not.toHaveBeenCalled();
      expect(screen.getByRole('status')).toHaveTextContent(
        '2 registros ainda não enviados serão mantidos neste aparelho e enviados depois.',
      );
      fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
      expect(updateSW).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Atualizar mesmo assim' })).toBeInTheDocument();
    });

    it('confirmando, espera o envio em andamento terminar e só então troca (nada na fila é tocado)', async () => {
      vi.useFakeTimers();
      try {
        const updateSW = vi.fn().mockResolvedValue(undefined);
        definirAplicador(updateSW);
        Object.defineProperty(navigator, 'serviceWorker', { value: new EventTarget(), configurable: true });
        lerSituacaoMock.mockResolvedValue(fila(1, 1)); // 1 item em voo
        marcarAtualizacaoDisponivel();
        render(<PWAUpdateToast />);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(0);
        });
        fireEvent.click(screen.getByRole('button', { name: 'Atualizar mesmo assim' }));
        await act(async () => {
          fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
          await vi.advanceTimersByTimeAsync(1000);
        });
        expect(updateSW).not.toHaveBeenCalled(); // ainda enviando

        lerSituacaoMock.mockResolvedValue(fila(1, 0)); // terminou; item continua na fila
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
        expect(updateSW).toHaveBeenCalledWith(true);
        // A troca só chama o SW: a UI nunca descarta nem altera itens da outbox.
        expect(lerSituacaoMock).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('fila ilegível (IndexedDB bloqueado): informa e deixa a saída manual, não trava para sempre', async () => {
      lerSituacaoMock.mockResolvedValue({ tipo: 'desconhecida' });
      marcarAtualizacaoDisponivel();
      render(<PWAUpdateToast />);
      expect(await screen.findByText(/Não deu para conferir os registros pendentes/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Atualizar mesmo assim' })).toBeInTheDocument();
    });

    it('quando a fila esvazia, passa a oferecer "Atualizar" normal', async () => {
      vi.useFakeTimers();
      try {
        lerSituacaoMock.mockResolvedValue(fila(1));
        marcarAtualizacaoDisponivel();
        render(<PWAUpdateToast />);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(0);
        });
        expect(screen.queryByRole('button', { name: 'Atualizar' })).toBeNull();

        lerSituacaoMock.mockResolvedValue(fila(0));
        await act(async () => {
          await vi.advanceTimersByTimeAsync(INTERVALO_REAVALIACAO_PENDENCIAS_MS);
        });
        expect(screen.getByRole('button', { name: 'Atualizar' })).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('se surgiu pendência depois do aviso, "Atualizar" não troca e passa a pedir confirmação', async () => {
    const updateSW = vi.fn().mockResolvedValue(undefined);
    definirAplicador(updateSW);
    marcarAtualizacaoDisponivel();
    render(<PWAUpdateToast />);
    const botao = await screen.findByRole('button', { name: 'Atualizar' });
    lerSituacaoMock.mockResolvedValue(fila(1));
    await act(async () => {
      fireEvent.click(botao);
    });
    expect(updateSW).not.toHaveBeenCalled();
    expect(toastWarningMock).toHaveBeenCalledWith('Surgiram registros pendentes', expect.anything());
    expect(await screen.findByRole('button', { name: 'Atualizar mesmo assim' })).toBeInTheDocument();
  });

  it('"Atualizar" aplica a versão nova', async () => {
    const updateSW = vi.fn().mockResolvedValue(undefined);
    definirAplicador(updateSW);
    Object.defineProperty(navigator, 'serviceWorker', { value: new EventTarget(), configurable: true });
    marcarAtualizacaoDisponivel();
    render(<PWAUpdateToast />);
    const botao = await screen.findByRole('button', { name: 'Atualizar' });
    await act(async () => {
      fireEvent.click(botao);
    });
    expect(updateSW).toHaveBeenCalledWith(true);
    expect(screen.getByRole('button', { name: 'Atualizando…' })).toBeDisabled();
  });

  it('"Agora não" esconde o aviso sem atualizar e conta a dispensa', async () => {
    const updateSW = vi.fn();
    definirAplicador(updateSW);
    marcarAtualizacaoDisponivel();
    render(<PWAUpdateToast />);
    fireEvent.click(await screen.findByRole('button', { name: 'Agora não' }));
    expect(screen.queryByText('Nova versão disponível')).toBeNull();
    expect(updateSW).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(CHAVE_REGISTRO)!).dispensadas).toBe(1);
  });

  it('o botão "Verificar atualização" de Ajustes reabre o aviso dispensado', async () => {
    marcarAtualizacaoDisponivel();
    render(<PWAUpdateToast />);
    fireEvent.click(await screen.findByRole('button', { name: 'Agora não' }));
    expect(screen.queryByText('Nova versão disponível')).toBeNull();
    act(() => pedirAviso());
    expect(await screen.findByText('Nova versão disponível')).toBeInTheDocument();
  });

  describe('escalonamento automático', () => {
    function abrirAppComRegistroAntigo(extra: object) {
      // Simula uma abertura anterior: registro gravado antes desta sessão.
      localStorage.setItem(
        CHAVE_REGISTRO,
        JSON.stringify({ build: 'dev', desde: Date.now() - 1000, dispensadas: 0, ...extra }),
      );
      __reiniciarPoliticaAtualizacao();
    }

    it('versão esperando há mais de 7 dias, mesmo com item parado na fila: aviso bloqueante e troca', async () => {
      vi.useFakeTimers();
      try {
        const updateSW = vi.fn().mockResolvedValue(undefined);
        definirAplicador(updateSW);
        Object.defineProperty(navigator, 'serviceWorker', { value: new EventTarget(), configurable: true });
        abrirAppComRegistroAntigo({ desde: Date.now() - PRAZO_ATUALIZACAO_MS - 1000 });
        lerSituacaoMock.mockResolvedValue(fila(1)); // item parado há dias
        marcarAtualizacaoDisponivel();
        render(<PWAUpdateToast />);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(0);
        });
        const aviso = screen.getByRole('alertdialog');
        expect(aviso).toHaveTextContent('Atualizando para a nova versão');
        expect(aviso).toHaveTextContent('Seus dados continuam aqui');
        expect(screen.queryByRole('button', { name: 'Agora não' })).toBeNull();
        expect(updateSW).not.toHaveBeenCalled();
        await act(async () => {
          await vi.advanceTimersByTimeAsync(ATRASO_AVISO_FORCADO_MS + 100);
        });
        expect(updateSW).toHaveBeenCalledWith(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('aviso dispensado várias vezes: aplicada na abertura seguinte', async () => {
      vi.useFakeTimers();
      try {
        definirAplicador(vi.fn().mockResolvedValue(undefined));
        Object.defineProperty(navigator, 'serviceWorker', { value: new EventTarget(), configurable: true });
        abrirAppComRegistroAntigo({ dispensadas: MAX_DISPENSAS });
        lerSituacaoMock.mockResolvedValue(fila(3));
        marcarAtualizacaoDisponivel();
        render(<PWAUpdateToast />);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(0);
        });
        expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it('versão recém-detectada nunca é forçada na mesma sessão', async () => {
      lerSituacaoMock.mockResolvedValue(fila(1));
      marcarAtualizacaoDisponivel();
      render(<PWAUpdateToast />);
      await screen.findByRole('status');
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('troca forçada com item em voo espera o envio terminar antes de recarregar', async () => {
      vi.useFakeTimers();
      try {
        const updateSW = vi.fn().mockResolvedValue(undefined);
        definirAplicador(updateSW);
        Object.defineProperty(navigator, 'serviceWorker', { value: new EventTarget(), configurable: true });
        abrirAppComRegistroAntigo({ dispensadas: MAX_DISPENSAS });
        lerSituacaoMock.mockResolvedValue(fila(1, 1));
        marcarAtualizacaoDisponivel();
        render(<PWAUpdateToast />);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(ATRASO_AVISO_FORCADO_MS + 2000);
        });
        expect(updateSW).not.toHaveBeenCalled();
        lerSituacaoMock.mockResolvedValue(fila(1, 0));
        await act(async () => {
          await vi.advanceTimersByTimeAsync(ATRASO_AVISO_FORCADO_MS + 1000);
        });
        expect(updateSW).toHaveBeenCalledWith(true);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('usa só tokens do design system (sem cor fixa nem style inline)', () => {
    const fonte = readFileSync(resolve(raiz, 'src/components/PWAUpdateToast.tsx'), 'utf8');
    expect(fonte).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    expect(fonte).not.toMatch(/style=\{\{/);
  });
});

describe('<AtualizacaoDoApp /> (Ajustes)', () => {
  beforeEach(() => {
    __reiniciarAtualizacaoPwa();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('mostra a versão em uso e verifica sem trocar a versão', async () => {
    const updateSW = vi.fn();
    definirAplicador(updateSW);
    const registro = { update: vi.fn().mockResolvedValue(undefined), installing: null, waiting: null };
    definirRegistro(registro);
    render(<AtualizacaoDoApp />);
    expect(screen.getByText(/Versão em uso:/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Verificar atualização' }));
    expect(await screen.findByText('Você já está na versão mais recente.')).toBeInTheDocument();
    expect(registro.update).toHaveBeenCalledTimes(1);
    expect(updateSW).not.toHaveBeenCalled();
  });

  it('com versão nova esperando, avisa e reabre o aviso global', async () => {
    const reabrir = vi.fn();
    ouvirPedidoDeAviso(reabrir);
    definirRegistro({ update: vi.fn().mockResolvedValue(undefined), installing: null, waiting: {} as ServiceWorker });
    render(<AtualizacaoDoApp />);
    fireEvent.click(screen.getByRole('button', { name: 'Verificar atualização' }));
    expect(await screen.findByText(/Há uma versão nova/)).toBeInTheDocument();
    expect(reabrir).toHaveBeenCalled();
  });
});

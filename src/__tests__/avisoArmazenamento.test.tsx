import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { garantirEventosReais } from './helpers/eventosReais';
import { AvisoArmazenamento } from '../components/AvisoArmazenamento';
import {
  avaliarSituacaoArmazenamento,
  iniciarCapturaDoPromptDeInstalacao,
  reiniciarEstadoInstalacaoParaTestes,
} from '../lib/instalacaoPwa';

// =============================================================================
// Aviso de armazenamento / instalação do PWA
// =============================================================================

// Listeners reais (independe de o setup.ts ainda stubar os eventos).
garantirEventosReais();

const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36';
const UA_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const nav = navigator as unknown as Record<string, unknown>;
const descritorUA = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(nav), 'userAgent');

interface Cenario {
  persistente: boolean | null;
  instalado: boolean;
  userAgent?: string;
}

function montarCenario({ persistente, instalado, userAgent = UA_ANDROID }: Cenario) {
  Object.defineProperty(nav, 'userAgent', { get: () => userAgent, configurable: true });
  Object.defineProperty(nav, 'storage', {
    configurable: true,
    value:
      persistente === null
        ? undefined
        : {
            persisted: vi.fn(async () => persistente),
            persist: vi.fn(async () => persistente),
          },
  });
  vi.stubGlobal(
    'matchMedia',
    vi.fn((consulta: string) => ({
      matches: instalado && consulta.includes('standalone'),
      media: consulta,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

describe('AvisoArmazenamento', () => {
  beforeEach(() => {
    reiniciarEstadoInstalacaoParaTestes();
    sessionStorage.clear();
  });

  afterEach(() => {
    delete nav.storage;
    if (descritorUA) delete nav.userAgent;
  });

  it('armazenamento não persistente (instalado): aparece o aviso', async () => {
    montarCenario({ persistente: false, instalado: true });
    render(<AvisoArmazenamento />);
    const aviso = await screen.findByRole('status');
    expect(aviso).toHaveTextContent(/não garantiu o armazenamento/);
  });

  it('não instalado (Android): orienta instalar na tela inicial', async () => {
    montarCenario({ persistente: true, instalado: false });
    render(<AvisoArmazenamento />);
    const aviso = await screen.findByRole('status');
    expect(aviso).toHaveTextContent(
      'Instale o app na tela inicial para não perder dados salvos sem internet.',
    );
  });

  it('persistente + instalado: não aparece', async () => {
    montarCenario({ persistente: true, instalado: true });
    render(<AvisoArmazenamento />);
    await waitFor(async () => expect(await avaliarSituacaoArmazenamento()).toBeNull());
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('sem API de storage + instalado: não aparece', async () => {
    montarCenario({ persistente: null, instalado: true });
    render(<AvisoArmazenamento />);
    await waitFor(async () => expect(await avaliarSituacaoArmazenamento()).toBeNull());
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('iPhone no Safari: texto sobre o Safari apagar os dados em 7 dias', async () => {
    montarCenario({ persistente: false, instalado: false, userAgent: UA_IPHONE });
    render(<AvisoArmazenamento />);
    const aviso = await screen.findByRole('status');
    expect(aviso).toHaveTextContent(
      'No iPhone, o Safari apaga os dados de sites sem uso por 7 dias. Toque em Compartilhar → Adicionar à Tela de Início.',
    );
    // No iPhone não existe o prompt de instalação.
    expect(screen.queryByRole('button', { name: 'Instalar' })).toBeNull();
  });

  it('fechar esconde o aviso e lembra só nesta sessão', async () => {
    montarCenario({ persistente: false, instalado: true });
    const { unmount } = render(<AvisoArmazenamento />);
    await screen.findByRole('status');

    fireEvent.click(screen.getByRole('button', { name: /fechar aviso/i }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(sessionStorage.getItem('aviso-armazenamento-fechado')).toBe('1');

    // Mesma sessão: continua escondido ao remontar.
    unmount();
    render(<AvisoArmazenamento />);
    await act(async () => {});
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('Android com beforeinstallprompt: botão "Instalar" abre o prompt', async () => {
    montarCenario({ persistente: false, instalado: false });
    iniciarCapturaDoPromptDeInstalacao();
    const prompt = vi.fn(async () => {});
    const evento = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    window.dispatchEvent(evento);

    render(<AvisoArmazenamento />);
    const botao = await screen.findByRole('button', { name: 'Instalar' });
    fireEvent.click(botao);
    await waitFor(() => expect(prompt).toHaveBeenCalled());
  });

  describe('aviso de espaço', () => {
    const MB = 1024 * 1024;
    function comEstimativa(usoMb: number, cotaMb: number) {
      montarCenario({ persistente: true, instalado: true });
      Object.defineProperty(nav, 'storage', {
        configurable: true,
        value: {
          persisted: vi.fn(async () => true),
          persist: vi.fn(async () => true),
          estimate: vi.fn(async () => ({ usage: usoMb * MB, quota: cotaMb * MB })),
        },
      });
    }

    it('estimate acima de 80%: mostra o percentual real e orienta enviar e baixar de novo', async () => {
      comEstimativa(850, 1000);
      render(<AvisoArmazenamento />);
      const aviso = await screen.findByRole('status');
      expect(aviso.textContent).toContain('85%');
      expect(aviso.textContent).toMatch(/envie os lançamentos/i);
      expect(aviso.textContent).toMatch(/baixe os dados de novo/i);
    });

    it('estimate abaixo de 80%: sem aviso', async () => {
      comEstimativa(100, 1000);
      render(<AvisoArmazenamento />);
      await act(async () => {
        await Promise.resolve();
      });
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('fechar o alerta de espaço usa chave própria e ele reaparece quando o uso sobe (80% -> 95%)', async () => {
      comEstimativa(800, 1000);
      render(<AvisoArmazenamento />);
      await screen.findByRole('status');
      fireEvent.click(screen.getByRole('button', { name: /fechar aviso/i }));
      expect(screen.queryByRole('status')).toBeNull();
      expect(sessionStorage.getItem('aviso-armazenamento-fechado')).toBeNull();
      expect(sessionStorage.getItem('aviso-espaco-dispensado-pct')).not.toBeNull();

      // Subida pequena: continua dispensado.
      act(() => {
        window.dispatchEvent(new CustomEvent('cache:quota-warning', { detail: { usagePct: 0.82 } }));
      });
      expect(screen.queryByRole('status')).toBeNull();

      // Subiu bastante: reaparece.
      act(() => {
        window.dispatchEvent(new CustomEvent('cache:quota-warning', { detail: { usagePct: 0.95 } }));
      });
      expect((await screen.findByRole('status')).textContent).toContain('95%');
    });

    it('dispensar o aviso de instalar não esconde o alerta de espaço', async () => {
      comEstimativa(100, 1000);
      Object.defineProperty(nav, 'storage', {
        configurable: true,
        value: { persisted: vi.fn(async () => false), estimate: vi.fn(async () => ({ usage: 100 * MB, quota: 1000 * MB })) },
      });
      render(<AvisoArmazenamento />);
      await screen.findByRole('status');
      fireEvent.click(screen.getByRole('button', { name: /fechar aviso/i }));
      expect(screen.queryByRole('status')).toBeNull();
      act(() => {
        window.dispatchEvent(new CustomEvent('cache:quota-warning', { detail: { usagePct: 0.9 } }));
      });
      expect((await screen.findByRole('status')).textContent).toContain('90%');
    });

    it('evento cache:quota-warning do monitor liga o aviso', async () => {
      comEstimativa(100, 1000);
      render(<AvisoArmazenamento />);
      await act(async () => {
        await Promise.resolve();
      });
      act(() => {
        window.dispatchEvent(new CustomEvent('cache:quota-warning', { detail: { usagePct: 0.92 } }));
      });
      const aviso = await screen.findByRole('status');
      expect(aviso.textContent).toContain('92%');
    });
  });
});

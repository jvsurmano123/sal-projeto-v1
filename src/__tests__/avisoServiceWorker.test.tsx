import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AvisoServiceWorker } from '@/components/AvisoServiceWorker';
import { EstadoOfflineDoApp } from '@/components/EstadoOfflineDoApp';
import { __reiniciarEstadoSw, estadoSw, registrarErroSw } from '@/lib/estadoServiceWorker';

const raiz = resolve(__dirname, '../..');

beforeEach(() => {
  __reiniciarEstadoSw();
  localStorage.clear();
  sessionStorage.clear();
});

describe('registerSW rejeitando → aviso na tela (#9)', () => {
  it('main.tsx passa onRegisterError ao registerSW e liga o monitor', () => {
    const main = readFileSync(resolve(raiz, 'src/main.tsx'), 'utf8');
    expect(main).toMatch(/onRegisterError\(erro\)\s*\{\s*registrarErroSw\(erro, 'registro'\)/);
    expect(main).toMatch(/iniciarMonitorSw\(/);
  });

  it('o callback do registerSW (simulado) faz o aviso persistente aparecer com ação de tentar de novo', () => {
    render(<AvisoServiceWorker />);
    expect(screen.queryByRole('alert')).toBeNull();

    // O que o main.tsx executa quando o register() do plugin rejeita:
    act(() => registrarErroSw(new Error('SecurityError: falha no registro'), 'registro'));

    const aviso = screen.getByRole('alert');
    expect(aviso).toHaveTextContent('Não foi possível preparar o app para uso offline');
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
    expect(localStorage.getItem('sal:erros-sw')).toContain('SecurityError');
  });

  it('SW que não ativou no prazo também gera o aviso', () => {
    render(<AvisoServiceWorker />);
    act(() => registrarErroSw(new Error('prazo'), 'tempo-esgotado'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('"Tentar de novo" refaz o registro do service worker', async () => {
    vi.stubEnv('DEV', false); // produção: registra o /sw.js do build
    const register = vi.fn().mockResolvedValue({});
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: new Promise(() => {}), getRegistration: vi.fn().mockResolvedValue(undefined), register },
    });
    render(<AvisoServiceWorker />);
    act(() => registrarErroSw(new Error('x'), 'registro'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    });
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
    expect(estadoSw()).toBe('verificando');
    expect(screen.queryByRole('alert')).toBeNull();
    vi.unstubAllEnvs();
  });

  it('fechar esconde só nesta sessão', () => {
    const { unmount } = render(<AvisoServiceWorker />);
    act(() => registrarErroSw(new Error('x'), 'registro'));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    expect(screen.queryByRole('alert')).toBeNull();
    unmount();
    sessionStorage.clear(); // próxima abertura
    render(<AvisoServiceWorker />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('com o SW ativo, ou sem suporte do navegador, não mostra aviso de falha', () => {
    render(<AvisoServiceWorker />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('<EstadoOfflineDoApp /> (Ajustes e Pronto para o campo)', () => {
  it('mostra o estado real e o último erro guardado', () => {
    render(<EstadoOfflineDoApp />);
    expect(screen.getByTestId('estado-offline-app')).toHaveTextContent('Modo offline: Verificando…');
    act(() => registrarErroSw(new Error('QuotaExceededError'), 'instalacao'));
    const caixa = screen.getByTestId('estado-offline-app');
    expect(caixa).toHaveTextContent('Modo offline: Com erro');
    expect(caixa).toHaveTextContent('QuotaExceededError');
    expect(screen.getByRole('button', { name: 'Preparar para uso offline de novo' })).toBeInTheDocument();
  });

  it('"não instalado" quando não ativou no prazo', () => {
    render(<EstadoOfflineDoApp />);
    act(() => registrarErroSw(new Error('prazo'), 'tempo-esgotado'));
    expect(screen.getByTestId('estado-offline-app')).toHaveTextContent('Modo offline: Não instalado');
  });
});

describe('ligação nas telas e no service worker', () => {
  const ler = (rel: string) => readFileSync(resolve(raiz, rel), 'utf8');
  it('Ajustes, Pronto para o campo e o App usam os componentes', () => {
    expect(ler('src/features/settings/components/SettingsPage.tsx')).toMatch(/<EstadoOfflineDoApp/);
    expect(ler('src/features/field/components/ProntoParaCampoPage.tsx')).toMatch(/<EstadoOfflineDoApp/);
    expect(ler('src/App.tsx')).toMatch(/<AvisoServiceWorker/);
  });
  it('sw.ts limpa precaches antigos', () => {
    expect(ler('src/sw.ts')).toMatch(/cleanupOutdatedCaches\(\)/);
  });
});

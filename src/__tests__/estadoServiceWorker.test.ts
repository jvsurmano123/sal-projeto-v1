import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  CHAVE_ERROS_SW,
  TEMPO_MAXIMO_ATIVACAO_MS,
  __reiniciarEstadoSw,
  estadoSw,
  errosRegistrados,
  iniciarMonitorSw,
  observarInstalacao,
  registrarErroSw,
  tentarDeNovoSw,
} from '@/lib/estadoServiceWorker';

type Ouvinte = () => void;
function fakeWorker(estadoInicial = 'installing') {
  const ouvintes: Ouvinte[] = [];
  const w = {
    state: estadoInicial,
    addEventListener: (_: string, fn: Ouvinte) => ouvintes.push(fn),
    mudar(novo: string) {
      w.state = novo;
      ouvintes.forEach((f) => f());
    },
  };
  return w;
}

function fakeContainer(ready: Promise<unknown>) {
  return {
    ready,
    getRegistration: vi.fn().mockResolvedValue(undefined),
    register: vi.fn().mockResolvedValue({}),
  } as unknown as ServiceWorkerContainer & {
    getRegistration: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
  };
}

describe('estado do service worker (#9)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    __reiniciarEstadoSw();
  });
  afterEach(() => vi.useRealTimers());

  it('sem suporte a service worker: estado próprio, sem aviso de falha', () => {
    iniciarMonitorSw(undefined);
    expect(estadoSw()).toBe('sem-suporte');
  });

  it('começa verificando e vira ativo quando o SW fica pronto', async () => {
    const pronto = Promise.resolve({});
    iniciarMonitorSw(fakeContainer(pronto));
    expect(estadoSw()).toBe('verificando');
    await pronto;
    await vi.advanceTimersByTimeAsync(0);
    expect(estadoSw()).toBe('ativo');
  });

  it('SW que não ativa no prazo: "não instalado" e erro registrado localmente', async () => {
    iniciarMonitorSw(fakeContainer(new Promise(() => {})));
    await vi.advanceTimersByTimeAsync(TEMPO_MAXIMO_ATIVACAO_MS - 1);
    expect(estadoSw()).toBe('verificando');
    await vi.advanceTimersByTimeAsync(1);
    expect(estadoSw()).toBe('nao-instalado');
    expect(errosRegistrados()[0]).toMatchObject({ origem: 'tempo-esgotado' });
  });

  it('se o SW ficar pronto depois do prazo, o aviso some (estado ativo)', async () => {
    let pronto!: (v: unknown) => void;
    iniciarMonitorSw(fakeContainer(new Promise((r) => (pronto = r))));
    await vi.advanceTimersByTimeAsync(TEMPO_MAXIMO_ATIVACAO_MS + 1);
    expect(estadoSw()).toBe('nao-instalado');
    pronto({});
    await vi.advanceTimersByTimeAsync(0);
    expect(estadoSw()).toBe('ativo');
  });

  it('erro de registro: estado erro e histórico em localStorage (guarda os 5 últimos)', () => {
    for (let i = 0; i < 7; i++) registrarErroSw(new Error(`falha ${i}`), 'registro');
    expect(estadoSw()).toBe('erro');
    const salvos = JSON.parse(localStorage.getItem(CHAVE_ERROS_SW)!);
    expect(salvos).toHaveLength(5);
    expect(salvos[0].mensagem).toBe('falha 6');
    expect(errosRegistrados()).toHaveLength(5);
  });

  it('aceita erro que não é Error e mensagem enorme', () => {
    registrarErroSw('texto solto', 'registro');
    registrarErroSw(new Error('x'.repeat(5000)), 'registro');
    expect(errosRegistrados()[1].mensagem).toBe('texto solto');
    expect(errosRegistrados()[0].mensagem.length).toBeLessThanOrEqual(300);
  });

  it('localStorage indisponível não derruba o registro do erro', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cota');
    });
    expect(() => registrarErroSw(new Error('a'), 'registro')).not.toThrow();
    expect(estadoSw()).toBe('erro');
    spy.mockRestore();
  });

  describe('observarInstalacao', () => {
    it('install que falha (worker fica "redundant") sem SW ativo vira erro de instalação', () => {
      const w = fakeWorker();
      const ouvintes: Record<string, Ouvinte> = {};
      const registro = {
        installing: w,
        active: null,
        addEventListener: (nome: string, fn: Ouvinte) => (ouvintes[nome] = fn),
      };
      observarInstalacao(registro as never);
      w.mudar('redundant');
      expect(estadoSw()).toBe('erro');
      expect(errosRegistrados()[0].origem).toBe('instalacao');
    });

    it('worker de ATUALIZAÇÃO que falha, com SW antigo ativo, não é erro (o offline atual segue valendo)', () => {
      const w = fakeWorker();
      observarInstalacao({ installing: w, active: {}, addEventListener: () => {} } as never);
      w.mudar('redundant');
      expect(estadoSw()).not.toBe('erro');
      expect(errosRegistrados()).toHaveLength(0);
    });

    it('observa também workers que aparecem depois (updatefound)', () => {
      const ouvintes: Record<string, Ouvinte> = {};
      const registro: Record<string, unknown> = {
        installing: null,
        active: null,
        addEventListener: (nome: string, fn: Ouvinte) => (ouvintes[nome] = fn),
      };
      observarInstalacao(registro as never);
      const w = fakeWorker();
      registro.installing = w;
      ouvintes.updatefound();
      w.mudar('redundant');
      expect(estadoSw()).toBe('erro');
    });
  });

  it('descobre o registro depois (o plugin registra no load) e avisa a falha de instalação antes do prazo', async () => {
    const w = fakeWorker();
    const c = fakeContainer(new Promise(() => {}));
    c.getRegistration
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue({ installing: w, active: null, addEventListener: () => {} });
    iniciarMonitorSw(c);
    await vi.advanceTimersByTimeAsync(2100);
    w.mudar('redundant');
    expect(estadoSw()).toBe('erro');
    expect(errosRegistrados()[0].origem).toBe('instalacao');
  });

  describe('tentarDeNovoSw', () => {
    it('sem registro: registra o /sw.js de novo e volta a verificar', async () => {
      const c = fakeContainer(new Promise(() => {}));
      registrarErroSw(new Error('x'), 'registro');
      await tentarDeNovoSw(c, { dev: false });
      expect(c.register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
      expect(estadoSw()).toBe('verificando');
    });

    it('registro que nunca ativou: desfaz o registro preso antes de registrar de novo', async () => {
      const c = fakeContainer(new Promise(() => {}));
      const unregister = vi.fn().mockResolvedValue(true);
      c.getRegistration.mockResolvedValue({ active: null, unregister, update: vi.fn() });
      await tentarDeNovoSw(c, { dev: false });
      expect(unregister).toHaveBeenCalled();
      expect(c.register).toHaveBeenCalled();
    });

    it('registro ativo: só atualiza (não desregistra o que funciona)', async () => {
      const c = fakeContainer(Promise.resolve({}));
      const unregister = vi.fn();
      const update = vi.fn().mockResolvedValue(undefined);
      c.getRegistration.mockResolvedValue({ active: {}, unregister, update });
      await tentarDeNovoSw(c, { dev: false });
      expect(update).toHaveBeenCalled();
      expect(unregister).not.toHaveBeenCalled();
      expect(c.register).not.toHaveBeenCalled();
    });

    it('falha ao tentar de novo: volta ao estado de erro e registra', async () => {
      const c = fakeContainer(new Promise(() => {}));
      c.register.mockRejectedValue(new Error('sem rede'));
      await tentarDeNovoSw(c, { dev: false });
      expect(estadoSw()).toBe('erro');
      expect(errosRegistrados()[0].mensagem).toBe('sem rede');
    });

    it('se continuar sem ativar, o prazo vale de novo', async () => {
      const c = fakeContainer(new Promise(() => {}));
      await tentarDeNovoSw(c, { dev: false });
      await vi.advanceTimersByTimeAsync(TEMPO_MAXIMO_ATIVACAO_MS + 1);
      expect(estadoSw()).toBe('nao-instalado');
    });
  });
});

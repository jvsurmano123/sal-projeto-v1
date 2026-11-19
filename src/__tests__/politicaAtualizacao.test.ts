import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  MAX_DISPENSAS,
  PRAZO_ATUALIZACAO_MS,
  INTERVALO_MIN_ENTRE_FORCADAS_MS,
  decidirModo,
  registrarDeteccao,
  registrarDispensa,
  registrarForcada,
  limparRegistro,
  aguardarEnvioEmVoo,
  __reiniciarPoliticaAtualizacao,
  type RegistroAtualizacao,
} from '@/lib/politicaAtualizacao';

const DIA = 24 * 60 * 60 * 1000;
const BUILD = 'build-A';

const contada = (aguardando: number, emEnvio = 0) => ({ tipo: 'contada' as const, aguardando, emEnvio });
const reg = (extra: Partial<RegistroAtualizacao> = {}): RegistroAtualizacao => ({
  build: BUILD,
  desde: 0,
  dispensadas: 0,
  ...extra,
});

describe('decidirModo', () => {
  it('sem pendência: livre (troca segura)', () => {
    expect(decidirModo({ situacao: contada(0), registro: reg(), agora: 1000, novoNestaSessao: true })).toBe('livre');
  });

  it('com pendência: bloqueado (informa, mas não troca sozinho)', () => {
    expect(decidirModo({ situacao: contada(2), registro: reg(), agora: 1000, novoNestaSessao: true })).toBe('bloqueado');
  });

  it('não deu para contar: bloqueado, nunca "livre" nem travado sem saída', () => {
    expect(
      decidirModo({ situacao: { tipo: 'desconhecida' }, registro: reg(), agora: 1000, novoNestaSessao: true }),
    ).toBe('bloqueado');
  });

  it('versão esperando há mais do prazo, em nova abertura: forçado, mesmo com pendência parada', () => {
    const agora = PRAZO_ATUALIZACAO_MS + 1;
    expect(decidirModo({ situacao: contada(3), registro: reg(), agora, novoNestaSessao: false })).toBe('forcado');
  });

  it('dentro do prazo: não força', () => {
    expect(
      decidirModo({ situacao: contada(3), registro: reg(), agora: PRAZO_ATUALIZACAO_MS - 1, novoNestaSessao: false }),
    ).toBe('bloqueado');
  });

  it('dispensou o aviso o número máximo de vezes: forçado na próxima abertura', () => {
    expect(
      decidirModo({
        situacao: contada(1),
        registro: reg({ dispensadas: MAX_DISPENSAS }),
        agora: DIA,
        novoNestaSessao: false,
      }),
    ).toBe('forcado');
    expect(
      decidirModo({
        situacao: contada(1),
        registro: reg({ dispensadas: MAX_DISPENSAS - 1 }),
        agora: DIA,
        novoNestaSessao: false,
      }),
    ).toBe('bloqueado');
  });

  it('nunca força na mesma sessão em que a versão foi detectada', () => {
    expect(
      decidirModo({
        situacao: contada(1),
        registro: reg({ dispensadas: MAX_DISPENSAS }),
        agora: 30 * DIA,
        novoNestaSessao: true,
      }),
    ).toBe('bloqueado');
  });

  it('forçado também quando não dá para contar a fila (nada a perder além do que o IndexedDB já guarda)', () => {
    expect(
      decidirModo({
        situacao: { tipo: 'desconhecida' },
        registro: reg(),
        agora: 8 * DIA,
        novoNestaSessao: false,
      }),
    ).toBe('forcado');
  });

  it('anti-laço: se já tentou forçar há pouco e a versão continua esperando, volta ao manual', () => {
    const agora = 8 * DIA;
    expect(
      decidirModo({
        situacao: contada(1),
        registro: reg({ ultimaForcadaEm: agora - INTERVALO_MIN_ENTRE_FORCADAS_MS + 1 }),
        agora,
        novoNestaSessao: false,
      }),
    ).toBe('bloqueado');
    expect(
      decidirModo({
        situacao: contada(1),
        registro: reg({ ultimaForcadaEm: agora - INTERVALO_MIN_ENTRE_FORCADAS_MS }),
        agora,
        novoNestaSessao: false,
      }),
    ).toBe('forcado');
  });
});

describe('registro persistido', () => {
  beforeEach(() => {
    localStorage.clear();
    __reiniciarPoliticaAtualizacao();
  });

  it('primeira detecção cria o registro e conta como "nesta sessão"', () => {
    const r = registrarDeteccao(BUILD, 5000);
    expect(r.novoNestaSessao).toBe(true);
    expect(r.registro).toMatchObject({ build: BUILD, desde: 5000, dispensadas: 0 });
  });

  it('abertura seguinte reaproveita o registro antigo (a data da primeira detecção não renova)', () => {
    registrarDeteccao(BUILD, 5000);
    __reiniciarPoliticaAtualizacao(); // simula fechar e abrir o app
    const r = registrarDeteccao(BUILD, 9000);
    expect(r.novoNestaSessao).toBe(false);
    expect(r.registro.desde).toBe(5000);
  });

  it('na mesma sessão, detectar de novo continua "nesta sessão"', () => {
    registrarDeteccao(BUILD, 5000);
    expect(registrarDeteccao(BUILD, 6000).novoNestaSessao).toBe(true);
  });

  it('registro de outro build (o app já foi atualizado) é descartado', () => {
    registrarDeteccao('build-velho', 1000);
    __reiniciarPoliticaAtualizacao();
    const r = registrarDeteccao(BUILD, 9000);
    expect(r.novoNestaSessao).toBe(true);
    expect(r.registro).toMatchObject({ build: BUILD, desde: 9000, dispensadas: 0 });
  });

  it('conta dispensas e marca tentativa forçada', () => {
    registrarDeteccao(BUILD, 1000);
    expect(registrarDispensa(BUILD).dispensadas).toBe(1);
    expect(registrarDispensa(BUILD).dispensadas).toBe(2);
    expect(registrarForcada(BUILD, 7777).ultimaForcadaEm).toBe(7777);
    limparRegistro();
    __reiniciarPoliticaAtualizacao();
    expect(registrarDeteccao(BUILD, 10).registro.dispensadas).toBe(0);
  });

  it('localStorage corrompido ou bloqueado não derruba: recomeça do zero', () => {
    localStorage.setItem('sal:atualizacao-pwa', '{não é json');
    expect(registrarDeteccao(BUILD, 1).registro.desde).toBe(1);
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cota');
    });
    expect(() => registrarDispensa(BUILD)).not.toThrow();
    spy.mockRestore();
  });
});

describe('aguardarEnvioEmVoo', () => {
  beforeEach(() => vi.useFakeTimers());

  it('segue direto quando nada está sendo enviado', async () => {
    const ler = vi.fn().mockResolvedValue(contada(2, 0));
    await aguardarEnvioEmVoo(ler);
    expect(ler).toHaveBeenCalledTimes(1);
  });

  it('espera o item em voo terminar antes de liberar a troca', async () => {
    const ler = vi
      .fn()
      .mockResolvedValueOnce(contada(1, 1))
      .mockResolvedValueOnce(contada(1, 1))
      .mockResolvedValue(contada(0, 0));
    let liberou = false;
    const p = aguardarEnvioEmVoo(ler, { passoMs: 100, maxMs: 5000 }).then(() => {
      liberou = true;
    });
    await vi.advanceTimersByTimeAsync(50);
    expect(liberou).toBe(false);
    await vi.advanceTimersByTimeAsync(300);
    await p;
    expect(liberou).toBe(true);
    expect(ler).toHaveBeenCalledTimes(3);
  });

  it('item travado "enviando" não segura a troca para sempre (o envio é idempotente e a outbox se recupera)', async () => {
    const ler = vi.fn().mockResolvedValue(contada(1, 1));
    const p = aguardarEnvioEmVoo(ler, { passoMs: 100, maxMs: 1000 });
    await vi.advanceTimersByTimeAsync(1200);
    await expect(p).resolves.toBeUndefined();
  });

  it('falha ao contar não segura a troca', async () => {
    const ler = vi.fn().mockResolvedValue({ tipo: 'desconhecida' });
    await expect(aguardarEnvioEmVoo(ler)).resolves.toBeUndefined();
  });
});

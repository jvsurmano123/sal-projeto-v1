/**
 * Issue #56: corrigir/descartar/tentarDeNovo não podem mexer em item que está
 * `enviando` (outra aba), e nenhum efeito otimista é desfeito antes de a
 * escrita no armazém ser confirmada. Duas instâncias no MESMO armazém = duas abas.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarOutbox } from '@/lib/outbox/processador';
import { ArmazemMemoria } from '@/lib/outbox/armazemMemoria';
import { criarTravaMemoria } from '@/lib/outbox/trava';
import { criarBancoLocalFalso } from '@/lib/outbox/otimista';
import type { AmbienteOutbox } from '@/lib/outbox/ambiente';
import type { Executor, ItemOutbox } from '@/lib/outbox/tipos';
import { ErroCorrecaoInvalida } from '@/lib/outbox/erros';

type P = { qtd: number };

/** Começa sem internet: `enfileirar` não dispara envio sozinho (testes determinísticos). */
function ambiente() {
  const amb = {
    internet: false,
    temInternet: async () => amb.internet,
    sessaoPronta: async () => true,
    agora: () => Date.now(),
  };
  return amb satisfies AmbienteOutbox & { internet: boolean };
}

function criarAba(armazem: ArmazemMemoria, executor: Executor, banco = criarBancoLocalFalso({})) {
  let n = 0;
  const amb = ambiente();
  const outbox = criarOutbox({
    armazem,
    ambiente: amb,
    trava: criarTravaMemoria('outbox', new Set()),
    janela: new EventTarget(),
    documento: null,
    canal: null,
    aleatorio: () => 0,
    estimarEspaco: async () => undefined,
    gerarId: () => `id-${++n}`,
    executores: [executor],
    bancoLocal: banco,
  } as never);
  return { outbox, banco, amb };
}

function executorMorte(chamadas: P[] = [], gate?: Promise<void>): Executor {
  return {
    tipo: 'morte',
    rotulo: 'Morte',
    descrever: (p: P) => `${p.qtd} animais`,
    validarCorrecao: (p: P) => (p.qtd > 0 ? null : 'Informe pelo menos 1 animal.'),
    efeitos: (p: P) => [{ tipo: 'animais_lote', loteId: 'L1', delta: -p.qtd }],
    async executar(payload: P) {
      chamadas.push(payload);
      await gate;
    },
  } as unknown as Executor;
}

const bancoComLote = () => criarBancoLocalFalso({ lots: [{ id: 'L1', name: 'Recria', animal_count: 50 }] });

let parar: Array<() => void> = [];
beforeEach(() => {
  parar = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  parar.forEach((p) => p());
  vi.restoreAllMocks();
});

/** Faz a "aba B" marcar `enviando` logo depois de a aba A ler o item. */
function marcarEnviandoApos(armazem: ArmazemMemoria, metodo: 'obter' | 'listarPorSeq', id: string) {
  const original = armazem[metodo].bind(armazem) as () => Promise<unknown>;
  const espiao = vi.spyOn(armazem, metodo as 'obter');
  (espiao as unknown as { mockImplementationOnce: (f: (...a: unknown[]) => Promise<unknown>) => void }).mockImplementationOnce(
    async (...args: unknown[]) => {
      const lido = await (original as (...a: unknown[]) => Promise<unknown>)(...args);
      await armazem.atualizar(id, { estado: 'enviando' }); // aba B marcou
      return lido;
    },
  );
}

/**
 * Roda `acao` UMA vez no intervalo entre a leitura do `descartar` e a sua escrita:
 * logo depois de `listarPorSeq` (implementação antiga: lê a fila e depois remove) ou
 * logo antes de `removerComDependentesSeNenhumEnviando` (implementação atômica).
 * Em qualquer das duas, a mudança concorrente acontece depois do que o descartar
 * "viu" e antes de ele escrever.
 */
function entreLeituraEEscrita(armazem: ArmazemMemoria, acao: () => Promise<void>) {
  let feito = false;
  const dispara = async () => {
    if (feito) return;
    feito = true;
    await acao();
  };
  const lerOriginal = armazem.listarPorSeq.bind(armazem);
  vi.spyOn(armazem, 'listarPorSeq').mockImplementation(async () => {
    const lido = await lerOriginal();
    await dispara();
    return lido;
  });
  const remover = armazem.removerComDependentesSeNenhumEnviando.bind(armazem);
  vi.spyOn(armazem, 'removerComDependentesSeNenhumEnviando').mockImplementation(async (id: string) => {
    await dispara();
    return remover(id);
  });
}

describe('corrigir/descartar contra item que sobe em outra aba (#56)', () => {
  it('corrigir: B marca enviando depois da leitura de A → A recusa em pt-BR e não altera o item', async () => {
    const armazem = new ArmazemMemoria();
    const banco = bancoComLote();
    const a = criarAba(armazem, executorMorte(), banco);
    a.outbox.definirBancoLocal(banco);
    const item = await a.outbox.enfileirar('morte', { qtd: 2 }, undefined);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 48 });

    marcarEnviandoApos(armazem, 'obter', item.id);
    const erro = await a.outbox.corrigir(item.id, { qtd: 5 }).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroCorrecaoInvalida);
    expect((erro as Error).message).toMatch(/sendo enviado agora/);

    const depois = (await armazem.obter(item.id)) as ItemOutbox;
    expect(depois.payload).toEqual({ qtd: 2 });
    expect(depois.estado).toBe('enviando');
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 48 });
  });

  it('descartar: B marca enviando depois da leitura de A → A recusa; item e efeito otimista intactos', async () => {
    const armazem = new ArmazemMemoria();
    const banco = bancoComLote();
    const a = criarAba(armazem, executorMorte(), banco);
    const item = await a.outbox.enfileirar('morte', { qtd: 2 });

    entreLeituraEEscrita(armazem, () => armazem.atualizar(item.id, { estado: 'enviando' })); // aba B marca DEPOIS da leitura
    await expect(a.outbox.descartar(item.id)).rejects.toThrow(/sendo enviado agora/);

    const depois = (await armazem.obter(item.id)) as ItemOutbox;
    expect(depois).toBeDefined();
    expect(depois.payload).toEqual({ qtd: 2 });
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 48 });
  });

  it('tentarDeNovo não tira o item de enviando se B marcou depois da leitura', async () => {
    const armazem = new ArmazemMemoria();
    const a = criarAba(armazem, executorMorte());
    const item = await a.outbox.enfileirar('morte', { qtd: 2 });
    marcarEnviandoApos(armazem, 'obter', item.id);
    await a.outbox.tentarDeNovo(item.id);
    expect((await armazem.obter(item.id))?.estado).toBe('enviando');
  });

  it('com o envio em curso de verdade: descartar e corrigir são recusados; o servidor recebe o payload original uma vez', async () => {
    const armazem = new ArmazemMemoria();
    const banco = bancoComLote();
    let liberar!: () => void;
    const gate = new Promise<void>((r) => (liberar = r));
    const chamadas: P[] = [];
    const b = criarAba(armazem, executorMorte(chamadas, gate), banco);
    const a = criarAba(armazem, executorMorte(), banco);
    const item = await a.outbox.enfileirar('morte', { qtd: 2 });

    b.amb.internet = true;
    const subindo = b.outbox.processarAgora();
    await vi.waitFor(() => expect(chamadas).toHaveLength(1));

    await expect(a.outbox.descartar(item.id)).rejects.toThrow(/sendo enviado agora/);
    await expect(a.outbox.corrigir(item.id, { qtd: 7 })).rejects.toBeInstanceOf(ErroCorrecaoInvalida);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 48 });

    liberar();
    await subindo;
    expect(chamadas).toEqual([{ qtd: 2 }]);
    expect(await armazem.contar()).toBe(0);
  });

  it('item descartado entre a leitura e a marca de enviando não é enviado', async () => {
    const armazem = new ArmazemMemoria();
    const chamadas: P[] = [];
    const b = criarAba(armazem, executorMorte(chamadas));
    await b.outbox.enfileirar('morte', { qtd: 2 });

    const original = armazem.obter.bind(armazem);
    vi.spyOn(armazem, 'obter').mockImplementationOnce(async (id: string) => {
      const lido = await original(id);
      await armazem.remover(id); // aba A descartou
      return lido;
    });
    b.amb.internet = true;
    await b.outbox.processarAgora();
    expect(chamadas).toHaveLength(0);
  });
});

describe('notificação ao gravar enviando (#56)', () => {
  it('assinarPendencias dispara quando o item vira enviando e a lista mostra enviando', async () => {
    const armazem = new ArmazemMemoria();
    let liberar!: () => void;
    const gate = new Promise<void>((r) => (liberar = r));
    const chamadas: P[] = [];
    const a = criarAba(armazem, executorMorte(chamadas, gate));
    await a.outbox.enfileirar('morte', { qtd: 2 });

    const avisos = vi.fn();
    parar.push(a.outbox.assinarPendencias(avisos));
    await vi.waitFor(() => expect(avisos).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 400));
    avisos.mockClear();

    a.amb.internet = true;
    const subindo = a.outbox.processarAgora();
    await vi.waitFor(() => expect(chamadas).toHaveLength(1));
    await vi.waitFor(() => expect(avisos).toHaveBeenCalled());
    expect((await a.outbox.listarPendencias())[0].estado).toBe('enviando');

    liberar();
    await subindo;
  });
});

describe('armazém: escritas condicionais (memória e Dexie)', () => {
  const item = (id: string, seq: number, estado: ItemOutbox['estado']): ItemOutbox =>
    ({ id, seq, estado, tipo: 'morte', payload: { qtd: 1 }, tentativas: 0, proximaTentativa: 0 }) as unknown as ItemOutbox;

  it.each([
    ['memória', async () => new ArmazemMemoria()],
    [
      'Dexie',
      async () => {
        const { ArmazemDexie, criarBancoOutbox } = await import('@/lib/outbox/armazemDexie');
        return ArmazemDexie.deBanco(criarBancoOutbox(`cas-${Math.random()}`));
      },
    ],
  ])('%s: atualiza/remove só se ninguém está enviando', async (_nome, fabrica) => {
    const arm = await fabrica();
    await arm.inserirSeAusente(item('a', 1, 'pendente'));
    await arm.inserirSeAusente(item('b', 2, 'enviando'));
    expect(await arm.atualizarSeNaoEnviando('a', { estado: 'falhou' })).toBe('ok');
    expect((await arm.obter('a'))?.estado).toBe('falhou');
    expect(await arm.atualizarSeNaoEnviando('b', { estado: 'falhou' })).toBe('enviando');
    expect((await arm.obter('b'))?.estado).toBe('enviando');
    expect(await arm.atualizarSeNaoEnviando('zz', { estado: 'falhou' })).toBe('ausente');
    // payload diferente do esperado → 'alterado', sem escrever
    expect(await arm.atualizarSeNaoEnviando('a', { estado: 'pendente' }, { payload: { qtd: 99 } })).toBe('alterado');
    expect((await arm.obter('a'))?.estado).toBe('falhou');
    expect(await arm.atualizarSeNaoEnviando('a', { estado: 'pendente' }, { payload: { qtd: 1 } })).toBe('ok');
    // cascata: 'c' depende de 'b' (enviando) → nada é removido
    await arm.inserirSeAusente({ ...item('c', 3, 'pendente'), dependeDe: ['b'] } as ItemOutbox);
    expect((await arm.removerComDependentesSeNenhumEnviando('b')).resultado).toBe('enviando');
    expect(await arm.contar()).toBe(3);
    const r = await arm.removerComDependentesSeNenhumEnviando('a');
    expect(r.resultado).toBe('ok');
    expect(r.removidos.map((i) => i.id)).toEqual(['a']);
    expect((await arm.removerComDependentesSeNenhumEnviando('zz')).resultado).toBe('ausente');
    expect(await arm.contar()).toBe(2);
  });
});

describe('revisão #56: resíduo enviando, versão do payload, dependentes novos', () => {
  it('item enviando residual dentro da trava é assumido e enviado (não trava a fila)', async () => {
    const armazem = new ArmazemMemoria();
    const chamadas: P[] = [];
    const a = criarAba(armazem, executorMorte(chamadas));
    const item = await a.outbox.enfileirar('morte', { qtd: 2 });
    await armazem.atualizar(item.id, { estado: 'enviando' }); // aba morreu no meio
    a.amb.internet = true;
    await a.outbox.processarAgora();
    expect(chamadas).toEqual([{ qtd: 2 }]);
    expect(await armazem.contar()).toBe(0);
  });

  it('corrigir de outra aba entre a leitura e a marca: envia o payload NOVO, nunca o velho', async () => {
    const armazem = new ArmazemMemoria();
    const chamadas: P[] = [];
    const b = criarAba(armazem, executorMorte(chamadas));
    const item = await b.outbox.enfileirar('morte', { qtd: 2 });
    const original = armazem.obter.bind(armazem);
    vi.spyOn(armazem, 'obter').mockImplementationOnce(async (id: string) => {
      const lido = await original(id);
      await armazem.atualizar(id, { payload: { qtd: 9 } }); // aba A corrigiu
      return lido;
    });
    b.amb.internet = true;
    await b.outbox.processarAgora();
    expect(chamadas).toEqual([{ qtd: 9 }]);
    expect(await armazem.obter(item.id)).toBeUndefined();
  });

  it('item que muda a cada leitura: não envia versão velha e a rodada termina (acorda depois)', async () => {
    const armazem = new ArmazemMemoria();
    const chamadas: P[] = [];
    const b = criarAba(armazem, executorMorte(chamadas));
    await b.outbox.enfileirar('morte', { qtd: 2 });
    vi.spyOn(armazem, 'atualizarSeNaoEnviando').mockResolvedValue('alterado');
    b.amb.internet = true;
    await b.outbox.processarAgora();
    expect(chamadas).toHaveLength(0);
  });

  it('item corrigido para falhou entre a leitura e a marca é reavaliado: não é enviado', async () => {
    const armazem = new ArmazemMemoria();
    const chamadas: P[] = [];
    const b = criarAba(armazem, executorMorte(chamadas));
    const item = await b.outbox.enfileirar('morte', { qtd: 2 });
    const original = armazem.obter.bind(armazem);
    vi.spyOn(armazem, 'obter').mockImplementationOnce(async (id: string) => {
      const lido = await original(id);
      await armazem.atualizar(id, { payload: { qtd: 9 }, estado: 'falhou' });
      return lido;
    });
    b.amb.internet = true;
    await b.outbox.processarAgora();
    expect(chamadas).toHaveLength(0);
    expect((await armazem.obter(item.id))?.estado).toBe('falhou');
  });

  it('corrigir é recusado se o item foi alterado em outra aba depois da leitura', async () => {
    const armazem = new ArmazemMemoria();
    const banco = bancoComLote();
    const a = criarAba(armazem, executorMorte(), banco);
    const item = await a.outbox.enfileirar('morte', { qtd: 2 });
    const original = armazem.obter.bind(armazem);
    vi.spyOn(armazem, 'obter').mockImplementationOnce(async (id: string) => {
      const lido = await original(id);
      await armazem.atualizar(id, { payload: { qtd: 9 } });
      return lido;
    });
    await expect(a.outbox.corrigir(item.id, { qtd: 5 })).rejects.toBeInstanceOf(ErroCorrecaoInvalida);
    expect((await armazem.obter(item.id))?.payload).toEqual({ qtd: 9 });
  });

  it('descartar remove também dependente enfileirado depois do instantâneo (sem dependeDe órfão)', async () => {
    const armazem = new ArmazemMemoria();
    const banco = bancoComLote();
    const a = criarAba(armazem, executorMorte(), banco);
    const pai = await a.outbox.enfileirar('morte', { qtd: 2 });
    // O dependente chega ENTRE a leitura e a remoção do descartar; com a fila lida
    // antes (implementação antiga) ele ficaria com `dependeDe` órfão.
    entreLeituraEEscrita(armazem, async () => {
      await a.outbox.enfileirar('morte', { qtd: 1 }, { dependeDe: [pai.id] });
    });
    const r = await a.outbox.descartar(pai.id);
    expect(r.descartados).toHaveLength(2);
    expect(await armazem.contar()).toBe(0);
    expect(banco.linha('lots', 'L1')).toMatchObject({ animal_count: 50 });
  });
});

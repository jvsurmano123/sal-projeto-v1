import { describe, expect, it } from 'vitest';
import { falha, fotoDoAparelho, paraInstante, sucesso, type FatoDoCampo, type PacoteDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { criarCofreDoCampoEmMemoria, criarRelogioEmMemoria } from '../../testes/index.ts';
import { criarLancarNoCampo } from './lancarNoCampo.ts';
import type { ServidorDoCampo } from './portas.ts';
import { criarSincronizarCampo } from './sincronizarCampo.ts';

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 1,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};
const G0 = '2026-12-03T10:00:00.000Z';
const HORA = 3_600_000;
type Resposta = Awaited<ReturnType<ServidorDoCampo['lerPacote']>>;

function comSacos(sacos: number, mudancas: Partial<PacoteDoCampo> = {}): PacoteDoCampo {
  const base = pacoteDoCampoDeTeste({ versoes: {}, geradoEm: G0 });
  return { ...base, suplementos: base.suplementos.map((s, n) => (n === 0 ? { ...s, sacos } : s)), ...mudancas };
}

function montar(desvioDoAparelho: number, sacos = 100) {
  const cofre = criarCofreDoCampoEmMemoria();
  const relogio = criarRelogioEmMemoria(paraInstante(Date.parse(G0) + desvioDoAparelho));
  let proximo = 0;
  const ids = { gerar: () => `01900000-0000-7000-9000-${String((proximo += 1)).padStart(12, '0')}` };
  let lerPacote: () => Promise<Resposta> = () => Promise.resolve(falha({ codigo: 'sem_conexao' as const }));
  const envios: number[] = [];
  const servidor: ServidorDoCampo = {
    lerPacote: () => lerPacote(),
    registrar: (_, itens) => {
      envios.push(itens.length);
      return Promise.resolve(sucesso(itens.map(({ id }) => ({ id, situacao: 'aceito' as const, erro: null }))));
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
  };
  return {
    cofre,
    envios,
    guardar: (mudancas: Partial<PacoteDoCampo> = {}) => cofre.guardarPacote(comSacos(sacos, mudancas)),
    responder: (nova: () => Promise<Resposta>) => {
      lerPacote = nova;
    },
    lancar: async (vezes = 1, diaFato = '2026-12-03') => {
      for (let n = 0; n < vezes; n += 1) {
        const usuario = usuarioDoCampo('capataz');
        const feito = await criarLancarNoCampo({ cofre, relogio, ids })({
          usuario,
          fazendaId: I.fazenda,
          diaFato,
          fato: DISTRIBUICAO,
        });
        if (!feito.ok) throw new Error(feito.erro.codigo);
      }
    },
    sincronizar: () => criarSincronizarCampo({ cofre, servidor, relogio })({ fazendaId: I.fazenda }),
    foto: async () => {
      const pacote = await cofre.lerPacote(I.fazenda);
      if (pacote === null) throw new Error('sem_pacote');
      return fotoDoAparelho(pacote, await cofre.lerFila(I.fazenda));
    },
  };
}

describe('QA SAA-60 · sincronização', () => {
  it.each([
    ['atrasado 1 hora', -HORA],
    ['na mesma hora do pacote', 0],
    ['1 ms à frente', 1],
    ['adiantado 3 horas', 3 * HORA],
  ])(
    'relógio %s: 30 aceites em duas partes ficam na foto e contam uma vez quando o pacote chega',
    async (_, desvio) => {
      const campo = montar(desvio);
      await campo.guardar();
      await campo.lancar(30);
      expect((await campo.sincronizar()).ok).toBe(false);
      expect(campo.envios).toEqual([25, 5]);
      const fila = await campo.cofre.lerFila(I.fazenda);
      expect(fila.every(({ situacao }) => situacao === 'aceito')).toBe(true);
      const antes = await campo.foto();
      expect([antes.suplementos[0]?.sacos, antes.eventos.length]).toEqual([70, 30]);
      const novo = { ...antes, geradoEm: '2026-12-03T10:05:00.000Z' };
      campo.responder(() => Promise.resolve(sucesso(novo)));
      expect((await campo.sincronizar()).ok).toBe(true);
      const depois = await campo.foto();
      expect([depois.suplementos[0]?.sacos, depois.eventos.length]).toEqual([70, 30]);
    },
  );

  it('63 dias depois o pacote sem o evento, com o saldo já baixado, não desconta de novo', async () => {
    const campo = montar(HORA);
    await campo.guardar();
    await campo.lancar(3);
    await campo.sincronizar();
    expect((await campo.foto()).suplementos[0]?.sacos).toBe(97);
    campo.responder(() => Promise.resolve(sucesso(comSacos(97, { geradoEm: '2027-02-04T12:00:00.000Z' }))));
    await campo.sincronizar();
    expect((await campo.foto()).suplementos[0]?.sacos).toBe(97);
  });

  it('sem pacote guardado, a hora do aceite é a do aparelho e nada quebra', async () => {
    const campo = montar(HORA);
    await campo.guardar();
    await campo.lancar();
    const [item] = await campo.cofre.lerFila(I.fazenda);
    if (item === undefined) throw new Error('fila_vazia');
    const vazio = montar(HORA);
    await vazio.cofre.enfileirar(item);
    await vazio.sincronizar();
    expect(await vazio.cofre.lerFila(I.fazenda)).toMatchObject([
      { situacao: 'aceito', enviadoEm: '2026-12-03T11:00:00.000Z' },
    ]);
  });

  it('lançamento feito enquanto o pacote novo baixa continua na fila e na foto', async () => {
    const campo = montar(-HORA);
    await campo.guardar();
    campo.responder(async () => {
      await campo.lancar();
      return sucesso(comSacos(100, { geradoEm: '2026-12-03T10:05:00.000Z' }));
    });
    await campo.sincronizar();
    expect((await campo.cofre.lerFila(I.fazenda))[0]?.situacao).toBe('aguardando_envio');
    expect((await campo.foto()).suplementos[0]?.sacos).toBe(99);
  });

  it('SONDA duas abas: pacote pedido antes do aceite e guardado depois', async () => {
    for (const [nome, desvio] of [
      ['atrasado', -HORA],
      ['certo', HORA],
    ] as const) {
      const campo = montar(desvio);
      await campo.guardar();
      let soltar: (resposta: Resposta) => void = () => undefined;
      campo.responder(() => new Promise<Resposta>((resolver) => (soltar = resolver)));
      const abaA = campo.sincronizar();
      await new Promise((pronto) => setTimeout(pronto, 5));
      await campo.lancar();
      campo.responder(() => Promise.resolve(falha({ codigo: 'sem_conexao' as const })));
      await campo.sincronizar();
      const noMeio = (await campo.foto()).suplementos[0]?.sacos;
      soltar(sucesso(comSacos(100, { geradoEm: '2026-12-03T10:05:00.000Z' })));
      await abaA;
      const fim = (await campo.foto()).suplementos[0]?.sacos;
      console.log(`SONDA-ABAS relógio ${nome}: no meio ${noMeio}, no fim ${fim} (certo: 99)`);
      expect(noMeio).toBe(99);
    }
  });
});

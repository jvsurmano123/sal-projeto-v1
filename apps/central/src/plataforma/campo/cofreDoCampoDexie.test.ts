import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  criarLancarNoCampo,
  criarRegistrarLancamento,
  criarSincronizarCampo,
  type ResultadoDoEnvio,
  type ServidorDoCampo,
} from '@central/aplicacao';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '@central/aplicacao/testes';
import { falha, sucesso, type FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { abrirBancoDoAparelho, type BancoDoAparelho } from './bancoDoAparelho.ts';
import { criarCofreDoCampoDexie } from './cofreDoCampoDexie.ts';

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

const usuario = usuarioDoCampo('capataz');
const abertos: BancoDoAparelho[] = [];
let sequencia = 0;

function novoNome(): string {
  sequencia += 1;
  return `campo-teste-${String(sequencia)}`;
}

function abrir(nome: string): BancoDoAparelho {
  const banco = abrirBancoDoAparelho(nome);
  abertos.push(banco);
  return banco;
}

function montar(nome: string, servidorDoTeste: ReturnType<typeof criarServidor>) {
  const cofre = criarCofreDoCampoDexie(abrir(nome));
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  let proximo = 0;
  const ids = {
    gerar: () => {
      proximo += 1;
      return `01900000-0000-7000-9000-${nome.slice(-4).padStart(4, '0')}${String(proximo).padStart(8, '0')}`;
    },
  };
  return {
    cofre,
    lancar: () =>
      criarLancarNoCampo({ cofre, relogio, ids })({
        usuario,
        fazendaId: I.fazenda,
        diaFato: HOJE_NO_CAMPO,
        fato: DISTRIBUICAO,
      }),
    sincronizar: () =>
      criarSincronizarCampo({ cofre, servidor: servidorDoTeste.servidor, relogio })({
        fazendaId: I.fazenda,
      }),
  };
}

function criarServidor() {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const registrar = criarRegistrarLancamento({
    lancamentos,
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  let ligado = true;
  const servidor: ServidorDoCampo = {
    lerPacote: () =>
      Promise.resolve(ligado ? sucesso(lancamentos.pacoteAtual()) : falha({ codigo: 'sem_conexao' as const })),
    registrar: async (_, enviados) => {
      if (!ligado) return falha({ codigo: 'sem_conexao' });
      const resultados: ResultadoDoEnvio[] = [];
      for (const lancamento of enviados) {
        const gravado = await registrar({ usuario, aparelhoId: 'aparelho-teste', lancamento });
        resultados.push({ id: lancamento.id, situacao: gravado.ok ? gravado.valor.situacao : 'recusado', erro: null });
      }
      return sucesso(resultados);
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    lerSituacoes: () => Promise.resolve(sucesso([])),
    fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
  };
  return {
    servidor,
    gravados: () => lancamentos.gravados(),
    ligar: () => {
      ligado = true;
    },
    desligar: () => {
      ligado = false;
    },
  };
}

afterEach(() => {
  for (const banco of abertos.splice(0)) banco.close();
});

describe('D-897 · cofre do aparelho no IndexedDB: nada perdido nem duplicado', () => {
  it('o lançamento feito sem sinal continua na fila depois de fechar e abrir o app, e é gravado uma vez', async () => {
    const nome = novoNome();
    const rede = criarServidor();
    await montar(nome, rede).sincronizar();
    rede.desligar();
    const antes = montar(nome, rede);
    expect((await antes.lancar()).ok).toBe(true);
    expect((await antes.lancar()).ok).toBe(true);

    const reaberto = montar(nome, rede);
    expect((await reaberto.cofre.lerFila(I.fazenda)).map(({ situacao }) => situacao)).toEqual([
      'aguardando_envio',
      'aguardando_envio',
    ]);
    rede.ligar();
    await reaberto.sincronizar();
    await reaberto.sincronizar();
    expect(rede.gravados()).toHaveLength(2);
    expect((await reaberto.cofre.lerFila(I.fazenda)).map(({ situacao }) => situacao)).toEqual(['aceito', 'aceito']);
  });

  it('enfileirar o mesmo lançamento duas vezes guarda um só', async () => {
    const nome = novoNome();
    const campo = montar(nome, criarServidor());
    await campo.sincronizar();
    await campo.lancar();
    const [item] = await campo.cofre.lerFila(I.fazenda);
    if (item === undefined) throw new Error('fila_vazia');
    await campo.cofre.enfileirar({ ...item });
    expect(await campo.cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it('a fila mantém a ordem de lançamento e avisa quem observa', async () => {
    const nome = novoNome();
    const campo = montar(nome, criarServidor());
    await campo.sincronizar();
    let avisos = 0;
    const parar = campo.cofre.observar(() => {
      avisos += 1;
    });
    await campo.lancar();
    await campo.lancar();
    await new Promise((resolver) => setTimeout(resolver, 50));
    parar();
    const fila = await campo.cofre.lerFila(I.fazenda);
    expect(fila.map(({ ordem }) => ordem)).toEqual([1, 2]);
    expect(avisos).toBeGreaterThan(0);
  });

  it('vários lançamentos sem sinal são todos gravados quando o sinal volta', async () => {
    const nome = novoNome();
    const rede = criarServidor();
    const campo = montar(nome, rede);
    await campo.sincronizar();
    rede.desligar();
    const sacos = (await campo.cofre.lerPacote(I.fazenda))?.suplementos[0]?.sacos ?? 0;
    for (let vez = 0; vez < Math.min(sacos, 100); vez += 1) await campo.lancar();
    rede.ligar();
    await campo.sincronizar();
    expect(rede.gravados()).toHaveLength(Math.min(sacos, 100));
  });
});

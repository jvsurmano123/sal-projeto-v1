import { describe, expect, it } from 'vitest';
import { falha, paraInstante, sucesso, type FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarCofreDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import { criarRegistrarLancamento } from '../servidor/registrarLancamento.ts';
import { criarLancarNoCampo } from './lancarNoCampo.ts';
import { criarLerCampo } from './lerCampo.ts';
import type { ResultadoDoEnvio, ServidorDoCampo } from './portas.ts';
import { criarSincronizarCampo } from './sincronizarCampo.ts';

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const VENDA: FatoDoCampo = {
  tipo: 'venda',
  payload: {
    loteId: I.loteGarrotes,
    linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 10 }],
    pesoVivoKg: null,
    gta: null,
  },
};

const usuario = usuarioDoCampo('capataz');
const OUTRA_PESSOA = '01900000-0000-4000-8018-000000000099';
const SEGREDO_HASH = 'a'.repeat(64);
type Rede = 'ligada' | 'caida' | 'resposta_perdida' | 'sem_pacote_novo';

function montar(relogioDoAparelho = criarRelogioEmMemoria(AGORA_NO_CAMPO)) {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  const cofre = criarCofreDoCampoEmMemoria();
  const autores = criarAutoresDoCampoEmMemoria({ [OUTRA_PESSOA]: { perfil: 'capataz' } }, [
    {
      aparelhoId: 'celular-a',
      usuarioId: OUTRA_PESSOA,
      fazendaId: I.fazenda,
      registradoEm: '2026-12-03T13:00:00.000Z',
      segredoHash: SEGREDO_HASH,
    },
    {
      aparelhoId: 'celular-a',
      usuarioId: usuario.id,
      fazendaId: I.fazenda,
      registradoEm: '2026-12-03T10:00:00.000Z',
      segredoHash: SEGREDO_HASH,
    },
  ]);
  const registrar = criarRegistrarLancamento({
    lancamentos,
    autores,
    relogio,
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  let rede: Rede = 'ligada';
  let proximo = 0;
  const servidor: ServidorDoCampo = {
    lerPacote: () =>
      Promise.resolve(
        rede === 'ligada' ? sucesso(lancamentos.pacoteAtual()) : falha({ codigo: 'sem_conexao' as const }),
      ),
    registrar: async (_, enviados) => {
      if (rede === 'caida') return falha({ codigo: 'sem_conexao' });
      const resultados: ResultadoDoEnvio[] = [];
      for (const lancamento of enviados) {
        const gravado = await registrar({ usuario, aparelhoId: 'celular-a', segredoHash: SEGREDO_HASH, lancamento });
        resultados.push({ id: lancamento.id, situacao: gravado.ok ? gravado.valor.situacao : 'recusado', erro: null });
      }
      return rede === 'resposta_perdida' ? falha({ codigo: 'sem_conexao' }) : sucesso(resultados);
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    lerSituacoes: () => Promise.resolve(sucesso([])),
    fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
  };
  const ids = {
    gerar: () => {
      proximo += 1;
      return `01900000-0000-7000-9000-00000000${String(proximo).padStart(4, '0')}`;
    },
  };
  return {
    cofre,
    lancamentos,
    lancar: (fato: FatoDoCampo) =>
      criarLancarNoCampo({ cofre, relogio: relogioDoAparelho, ids })({
        usuario,
        fazendaId: I.fazenda,
        diaFato: HOJE_NO_CAMPO,
        fato,
      }),
    sincronizar: () => criarSincronizarCampo({ cofre, servidor, relogio: relogioDoAparelho })({ fazendaId: I.fazenda }),
    ler: async () => {
      const campo = await criarLerCampo({ cofre, relogio: relogioDoAparelho })(I.fazenda);
      if (campo === null) throw new Error('sem_pacote');
      return campo;
    },
    trocarRede: (nova: Rede) => {
      rede = nova;
    },
  };
}

describe('D-202 · D-209 · D-713 · lançar sem internet e sincronizar depois', () => {
  it('sem o pacote no aparelho não lança', async () => {
    expect(await montar().lancar(DISTRIBUICAO)).toEqual({ ok: false, erro: { codigo: 'sem_pacote_no_aparelho' } });
  });

  it('lança sem internet, vê o saldo baixar e grava uma vez só quando a rede volta', async () => {
    const campo = montar();
    await campo.sincronizar();
    campo.trocarRede('caida');
    expect((await campo.lancar(DISTRIBUICAO)).ok).toBe(true);
    expect(await campo.sincronizar()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    const parado = await campo.ler();
    expect([parado.fila[0]?.situacao, parado.foto.suplementos[0]?.sacos]).toEqual(['aguardando_envio', 7]);

    campo.trocarRede('ligada');
    await campo.sincronizar();
    await campo.sincronizar();
    const enviado = await campo.ler();
    expect(campo.lancamentos.gravados()).toHaveLength(1);
    expect([enviado.fila[0]?.situacao, enviado.foto.suplementos[0]?.sacos]).toEqual(['aceito', 7]);
  });

  it('a resposta que se perde no caminho não duplica o lançamento', async () => {
    const campo = montar();
    await campo.sincronizar();
    await campo.lancar(DISTRIBUICAO);
    campo.trocarRede('resposta_perdida');
    await campo.sincronizar();
    campo.trocarRede('ligada');
    await campo.sincronizar();
    expect(campo.lancamentos.gravados()).toHaveLength(1);
    expect((await campo.ler()).foto.suplementos[0]?.sacos).toBe(7);
  });

  it('ADR-0013 · com o relógio atrasado, o aceito fica na foto até o pacote novo chegar', async () => {
    const campo = montar(criarRelogioEmMemoria(paraInstante(Date.parse('2026-12-03T09:00:00.000Z'))));
    await campo.sincronizar();
    await campo.lancar(DISTRIBUICAO);
    campo.trocarRede('sem_pacote_novo');
    expect((await campo.sincronizar()).ok).toBe(false);
    const aceito = await campo.ler();
    expect([aceito.fila[0]?.situacao, aceito.foto.suplementos[0]?.sacos]).toEqual(['aceito', 7]);
    campo.trocarRede('ligada');
    await campo.sincronizar();
    expect((await campo.ler()).foto.suplementos[0]?.sacos).toBe(7);
  });

  it('o segundo lançamento confere o saldo que sobrou do primeiro', async () => {
    const campo = montar();
    await campo.sincronizar();
    await campo.lancar(DISTRIBUICAO);
    await campo.lancar(DISTRIBUICAO);
    expect(await campo.lancar(DISTRIBUICAO)).toMatchObject({ erro: { codigo: 'produto_pronto_insuficiente' } });
  });

  it('D-055 · o que espera aprovação aparece no histórico sem mudar o rebanho', async () => {
    const campo = montar();
    await campo.sincronizar();
    expect(await campo.lancar(VENDA)).toMatchObject({ ok: true, valor: { decisao: 'pode_com_aprovacao' } });
    const cabecas = (foto: Awaited<ReturnType<typeof campo.ler>>['foto']) =>
      foto.lotes.find(({ id }) => id === I.loteGarrotes)?.composicao[0]?.cabecas;
    const antes = await campo.ler();
    expect([antes.foto.eventos[0]?.situacao, cabecas(antes.foto)]).toEqual(['aguardando_aprovacao', 100]);
    await campo.sincronizar();
    const depois = await campo.ler();
    expect([depois.fila[0]?.situacao, cabecas(depois.foto)]).toEqual(['aguardando_aprovacao', 100]);
  });

  it('D-956 · envia a fila de dois autores no nome de cada um, sem deixar a pessoa logada editar a do outro', async () => {
    const campo = montar();
    await campo.sincronizar();
    await campo.lancar(DISTRIBUICAO);
    const [item] = await campo.cofre.lerFila(I.fazenda);
    if (item === undefined) throw new Error('fila_vazia');
    await campo.cofre.enfileirar({
      ...item,
      autorId: OUTRA_PESSOA,
      lancamento: {
        ...item.lancamento,
        id: '01900000-0000-7000-9000-000000009999',
        autorId: OUTRA_PESSOA,
        registradoEm: '2026-12-03T13:30:00.000Z',
      },
    });
    await campo.sincronizar();
    const fila = (await campo.ler()).fila;
    expect(fila.map(({ autorId, situacao }) => [autorId, situacao])).toEqual([
      [usuario.id, 'aceito'],
      [OUTRA_PESSOA, 'aceito'],
    ]);
    expect(fila.filter(({ autorId }) => autorId === usuario.id)).toHaveLength(1);
    expect(campo.lancamentos.gravados().map(({ autorId }) => autorId)).toEqual([usuario.id, OUTRA_PESSOA]);
  });
});

import { describe, expect, it } from 'vitest';
import { falha, sucesso, type FatoDoCampo } from '@central/dominio';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import {
  AGORA_NO_CAMPO,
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
type Rede = 'ligada' | 'caida' | 'resposta_perdida';

function montar() {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const relogio = criarRelogioEmMemoria(AGORA_NO_CAMPO);
  const cofre = criarCofreDoCampoEmMemoria();
  const registrar = criarRegistrarLancamento({
    lancamentos,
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
        const gravado = await registrar({ usuario, aparelhoId: 'celular-a', lancamento });
        resultados.push({ id: lancamento.id, situacao: gravado.ok ? gravado.valor.situacao : 'recusado', erro: null });
      }
      return rede === 'resposta_perdida' ? falha({ codigo: 'sem_conexao' }) : sucesso(resultados);
    },
    decidir: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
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
      criarLancarNoCampo({ cofre, relogio, ids })({ usuario, fazendaId: I.fazenda, diaFato: HOJE_NO_CAMPO, fato }),
    sincronizar: () =>
      criarSincronizarCampo({ cofre, servidor, relogio })({ fazendaId: I.fazenda, autorId: usuario.id }),
    ler: async () => {
      const campo = await criarLerCampo({ cofre, relogio })(I.fazenda);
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

  it('não envia o que outra pessoa deixou no mesmo aparelho', async () => {
    const campo = montar();
    await campo.sincronizar();
    await campo.lancar(DISTRIBUICAO);
    const [item] = await campo.cofre.lerFila(I.fazenda);
    if (item === undefined) throw new Error('fila_vazia');
    await campo.cofre.enfileirar({
      ...item,
      autorId: 'outra-pessoa',
      lancamento: { ...item.lancamento, id: '01900000-0000-7000-9000-000000009999' },
    });
    await campo.sincronizar();
    expect((await campo.ler()).fila.map(({ situacao }) => situacao)).toEqual(['aceito', 'aguardando_envio']);
  });
});

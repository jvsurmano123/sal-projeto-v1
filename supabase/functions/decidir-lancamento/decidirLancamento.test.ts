import assert from 'node:assert/strict';
import type { DiaDaFazenda, FatoDoCampo, Instante, UsuarioParaAutorizar } from '@central/dominio';
import {
  IDS_DO_CAMPO as I,
  diaDeTeste,
  instanteDeTeste,
  lancamentoDeTeste,
  pacoteDoCampoDeTeste,
  usuarioDoCampo,
} from '@central/dominio/testes';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirDecidirLancamento } from './decidirLancamento.ts';

const TRANSFERENCIA: FatoDoCampo = {
  tipo: 'transferencia',
  payload: {
    loteId: I.loteGarrotes,
    destinos: [
      {
        pastoId: I.pastoSul,
        juntarComLoteId: null,
        novoNome: 'Garrotes do Sul',
        linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
      },
    ],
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

const AJUSTE: FatoDoCampo = {
  tipo: 'estoque_ajuste',
  payload: { insumoId: I.sal, quilosContados: 10, saldoNaContagem: 8, motivo: 'contagem' },
};

const CAPATAZ_DESTINO: UsuarioParaAutorizar = {
  ...usuarioDoCampo('capataz', [I.retiroSul]),
  id: 'capataz-destino',
};

const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  vinculos: [{ papel: 'dono_cliente', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

function como(usuario: UsuarioParaAutorizar, id: string): UsuarioParaAutorizar {
  return { ...usuario, id };
}

const ADMIN = como(usuarioDoCampo('admin'), 'admin');
const GERENTE = como(usuarioDoCampo('gerente'), 'gerente');
const OUTRO_CAPATAZ = como(usuarioDoCampo('capataz', [I.retiroNorte]), 'outro-capataz');
const VAQUEIRO = como(usuarioDoCampo('vaqueiro'), 'vaqueiro');
const SUPRIMENTADOR = como(usuarioDoCampo('suplementador'), 'suplementador');

async function comPendente(
  fato: FatoDoCampo,
  opcoes: {
    readonly destinoTemCapataz?: boolean;
    readonly registradoEm?: string;
    readonly usuario?: UsuarioParaAutorizar;
    readonly autor?: UsuarioParaAutorizar;
    readonly agora?: Instante;
    readonly gravadoEm?: Instante;
    readonly diaFato?: DiaDaFazenda;
  } = {},
) {
  const pacote = pacoteDoCampoDeTeste({
    capatazes: opcoes.destinoTemCapataz === false ? [] : [{ usuarioId: CAPATAZ_DESTINO.id, retiros: [I.retiroSul] }],
  });
  const montado = montarServidorDoCampoEmMemoria('capataz', [], {
    pacote,
    usuario: opcoes.usuario ?? ADMIN,
    ...(opcoes.agora === undefined ? {} : { agora: opcoes.agora }),
    ...(opcoes.gravadoEm === undefined ? {} : { gravadoEm: opcoes.gravadoEm }),
  });
  const lancamento = lancamentoDeTeste(fato, {
    registradoEm: opcoes.registradoEm ?? '2026-12-03T12:00:00.000Z',
    ...(opcoes.diaFato === undefined ? {} : { diaFato: opcoes.diaFato }),
  });
  await montado.servidor.registrarLancamento({
    usuario: opcoes.autor ?? usuarioDoCampo('capataz', [I.retiroNorte]),
    aparelhoId: 'celular-a',
    lancamento,
  });
  const pedido = { fazendaId: I.fazenda, eventoId: lancamento.id, decisao: 'aprovado' as const, motivo: null };
  return { ...montado, pedido, funcao: definirDecidirLancamento(montado.servidor) };
}

Deno.test('D-967 · transferência entre retiros', async (t) => {
  await t.step('o capataz do retiro de destino recebe e o lote muda de pasto', async () => {
    const { funcao, pedido, lancamentos } = await comPendente(TRANSFERENCIA, { usuario: CAPATAZ_DESTINO });
    const { status, corpo } = await chamarFuncao(funcao, pedido);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { eventoId: pedido.eventoId, situacao: 'aceito' } });
    const lote = lancamentos.pacoteAtual().lotes.find(({ id }) => id === I.loteGarrotes);
    assert.equal(lote?.pastoId, I.pastoSul);
  });

  await t.step('capataz de outro retiro, vaqueiro e suplementador recebem 403 tipado', async () => {
    for (const usuario of [OUTRO_CAPATAZ, VAQUEIRO, SUPRIMENTADOR]) {
      const { funcao, pedido } = await comPendente(TRANSFERENCIA, { usuario });
      const { status, corpo } = await chamarFuncao(funcao, pedido);
      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'transferencia_so_pelo_capataz_do_destino' }] });
    }
  });

  await t.step('gerente, dono e admin só recebem depois de dois dias com capataz', async () => {
    for (const usuario of [GERENTE, DONO, ADMIN]) {
      const antes = await comPendente(TRANSFERENCIA, { usuario, destinoTemCapataz: true });
      assert.equal((await chamarFuncao(antes.funcao, antes.pedido)).status, 403);
      const depois = await comPendente(TRANSFERENCIA, {
        usuario,
        agora: instanteDeTeste('2026-12-05T14:00:00.000Z'),
      });
      assert.equal((await chamarFuncao(depois.funcao, depois.pedido)).status, 200);
    }
    const proprio = await comPendente(TRANSFERENCIA, { usuario: usuarioDoCampo('capataz', [I.retiroSul]) });
    const { status, corpo } = await chamarFuncao(proprio.funcao, proprio.pedido);
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'nao_pode_decidir_o_proprio_lancamento' }] });
  });

  await t.step('sem capataz, admin recebe sem esperar', async () => {
    const { funcao, pedido } = await comPendente(TRANSFERENCIA, {
      usuario: ADMIN,
      destinoTemCapataz: false,
    });
    assert.equal((await chamarFuncao(funcao, pedido)).status, 200);
  });

  await t.step('os dois dias contam da gravação no servidor, não do relógio do aparelho', async () => {
    const atrasado = await comPendente(TRANSFERENCIA, {
      usuario: ADMIN,
      destinoTemCapataz: true,
      registradoEm: '2026-12-01T12:00:00.000Z',
      diaFato: diaDeTeste('2026-12-01'),
    });
    assert.equal((await chamarFuncao(atrasado.funcao, atrasado.pedido)).status, 403);
    const depois = await comPendente(TRANSFERENCIA, {
      usuario: ADMIN,
      destinoTemCapataz: true,
      registradoEm: '2026-12-01T12:00:00.000Z',
      diaFato: diaDeTeste('2026-12-01'),
      agora: instanteDeTeste('2026-12-05T14:00:00.000Z'),
    });
    assert.equal((await chamarFuncao(depois.funcao, depois.pedido)).status, 200);
  });
});

Deno.test('D-970 · compra, venda e abate', async (t) => {
  await t.step('o admin aprova a venda e as cabeças saem do lote', async () => {
    const { funcao, pedido, lancamentos } = await comPendente(VENDA);
    const { status, corpo } = await chamarFuncao(funcao, pedido);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { eventoId: pedido.eventoId, situacao: 'aceito' } });
    const lote = lancamentos.pacoteAtual().lotes.find(({ id }) => id === I.loteGarrotes);
    assert.equal(lote?.composicao[0]?.cabecas, 90);
  });

  await t.step('o dono aprova e o gerente é recusado com código tipado', async () => {
    const dono = await comPendente(VENDA, { usuario: DONO });
    assert.equal((await chamarFuncao(dono.funcao, dono.pedido)).status, 200);
    const gerente = await comPendente(VENDA, { usuario: GERENTE });
    const { status, corpo } = await chamarFuncao(gerente.funcao, gerente.pedido);
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'compra_venda_abate_so_admin_ou_dono' }] });
  });
});

Deno.test('D-971 · ajuste de estoque', async (t) => {
  await t.step('gerente, dono e admin aprovam', async () => {
    const autor = usuarioDoCampo('gerente');
    const gerente = await comPendente(AJUSTE, { usuario: GERENTE, autor });
    assert.equal((await chamarFuncao(gerente.funcao, gerente.pedido)).status, 200);
    const dono = await comPendente(AJUSTE, { usuario: DONO, autor });
    assert.equal((await chamarFuncao(dono.funcao, dono.pedido)).status, 200);
    const admin = await comPendente(AJUSTE, { usuario: ADMIN, autor });
    assert.equal((await chamarFuncao(admin.funcao, admin.pedido)).status, 200);
  });
});

Deno.test('C4 · B4.1 · a exceção aprovar vale para os lançamentos do campo', async (t) => {
  await t.step('o admin com aprovar desligado é recusado, e a negativa entra na auditoria', async () => {
    const desligado = como(usuarioDoCampo('admin', [I.retiroNorte], { aprovar: 'desliga' }), 'admin-desligado');
    const { funcao, pedido, lancamentos } = await comPendente(VENDA, { usuario: desligado });
    const { status, corpo } = await chamarFuncao(funcao, pedido);
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_desligada_para_o_usuario' }] });
    assert.equal(lancamentos.negativas().at(-1)?.codigo, 'acao_desligada_para_o_usuario');
  });

  await t.step('D-1014 · o gerente com aprovar ligado decide a venda e o capataz, o ajuste', async () => {
    const ligado = como(usuarioDoCampo('gerente', [I.retiroNorte], { aprovar: 'liga' }), 'gerente-ligado');
    const venda = await comPendente(VENDA, { usuario: ligado });
    assert.equal((await chamarFuncao(venda.funcao, venda.pedido)).status, 200);
    const capataz = como(usuarioDoCampo('capataz', [I.retiroNorte], { aprovar: 'liga' }), 'capataz-ligado');
    const ajuste = await comPendente(AJUSTE, { usuario: capataz, autor: usuarioDoCampo('gerente') });
    assert.equal((await chamarFuncao(ajuste.funcao, ajuste.pedido)).status, 200);
  });
});

Deno.test('D-991 · negativa e lote a caminho', async (t) => {
  await t.step('a negativa entra na auditoria', async () => {
    const { funcao, pedido, lancamentos } = await comPendente(TRANSFERENCIA, { usuario: OUTRO_CAPATAZ });
    const { status } = await chamarFuncao(funcao, pedido);
    assert.equal(status, 403);
    assert.deepEqual(lancamentos.negativas().at(-1), {
      fazendaId: I.fazenda,
      eventoId: pedido.eventoId,
      decisorId: OUTRO_CAPATAZ.id,
      codigo: 'transferencia_so_pelo_capataz_do_destino',
    });
  });

  await t.step('evento novo no lote a caminho é recusado com erro tipado', async () => {
    const { servidor } = await comPendente(TRANSFERENCIA, { usuario: CAPATAZ_DESTINO });
    const morte: FatoDoCampo = {
      tipo: 'morte',
      payload: {
        loteId: I.loteGarrotes,
        composicaoId: I.linhaGarrotes,
        cabecas: 1,
        causaId: I.raiva,
        descricao: null,
        observacao: null,
      },
    };
    const resultado = await servidor.registrarLancamento({
      usuario: usuarioDoCampo('capataz', [I.retiroNorte]),
      aparelhoId: 'celular-a',
      lancamento: lancamentoDeTeste(morte),
    });
    if (resultado.ok) throw new Error('esperava lote_a_caminho');
    assert.equal(resultado.erro.codigo, 'lote_a_caminho');
  });
});

Deno.test('D-206 · ajustar na revisão', async (t) => {
  const AJUSTE_DA_VENDA = {
    payload: {
      loteId: I.loteGarrotes,
      linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 8 }],
      pesoVivoKg: null,
      gta: null,
    },
  };

  await t.step('ajustar grava o valor ajustado com autor e motivo, e aplica o valor ajustado', async () => {
    const { funcao, pedido, lancamentos } = await comPendente(VENDA);
    const { status, corpo } = await chamarFuncao(funcao, {
      ...pedido,
      decisao: 'ajustado',
      motivo: 'o comprador levou 8, não 10',
      ajuste: AJUSTE_DA_VENDA,
    });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { eventoId: pedido.eventoId, situacao: 'aceito' } });
    const [ajuste] = lancamentos.ajustes();
    assert.deepEqual(
      { ...ajuste, correcaoId: typeof ajuste?.correcaoId },
      {
        eventoId: pedido.eventoId,
        decisorId: ADMIN.id,
        motivo: 'o comprador levou 8, não 10',
        payloadAjustado: AJUSTE_DA_VENDA.payload,
        correcaoId: 'string',
      },
    );
    const original = lancamentos.gravados().find(({ lancamento }) => lancamento.id === pedido.eventoId);
    assert.deepEqual(original?.lancamento.payload, VENDA.payload);
    const lote = lancamentos.pacoteAtual().lotes.find(({ id }) => id === I.loteGarrotes);
    assert.equal(lote?.composicao[0]?.cabecas, 92);
  });

  await t.step('ajustar sem motivo é recusado e nada muda', async () => {
    const { funcao, pedido, lancamentos } = await comPendente(VENDA);
    const { status, corpo } = await chamarFuncao(funcao, {
      ...pedido,
      decisao: 'ajustado',
      motivo: null,
      ajuste: AJUSTE_DA_VENDA,
    });
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'motivo_do_ajuste_obrigatorio' }] });
    assert.deepEqual(lancamentos.ajustes(), []);
    const lote = lancamentos.pacoteAtual().lotes.find(({ id }) => id === I.loteGarrotes);
    assert.equal(lote?.composicao[0]?.cabecas, 100);
  });

  await t.step('ajuste sem valor, fora do formato ou em transferência é recusado com código tipado', async () => {
    const semValor = await comPendente(VENDA);
    const semAjuste = await chamarFuncao(semValor.funcao, { ...semValor.pedido, decisao: 'ajustado', motivo: 'x' });
    assert.deepEqual(semAjuste.corpo, { ok: false, erros: [{ codigo: 'ajuste_invalido' }] });
    const foraDoFormato = await comPendente(VENDA);
    const invalido = await chamarFuncao(foraDoFormato.funcao, {
      ...foraDoFormato.pedido,
      decisao: 'ajustado',
      motivo: 'x',
      ajuste: { payload: { loteId: I.loteGarrotes } },
    });
    assert.deepEqual(invalido.corpo, { ok: false, erros: [{ codigo: 'ajuste_invalido' }] });
    const transferencia = await comPendente(TRANSFERENCIA, { usuario: CAPATAZ_DESTINO });
    const naTransferencia = await chamarFuncao(transferencia.funcao, {
      ...transferencia.pedido,
      decisao: 'ajustado',
      motivo: 'x',
      ajuste: { payload: TRANSFERENCIA.payload },
    });
    assert.deepEqual(naTransferencia.corpo, { ok: false, erros: [{ codigo: 'ajuste_fora_do_tipo' }] });
  });

  await t.step('quem não pode aprovar também não ajusta', async () => {
    const { funcao, pedido, lancamentos } = await comPendente(VENDA, { usuario: GERENTE });
    const { status } = await chamarFuncao(funcao, {
      ...pedido,
      decisao: 'ajustado',
      motivo: 'x',
      ajuste: AJUSTE_DA_VENDA,
    });
    assert.equal(status, 403);
    assert.deepEqual(lancamentos.ajustes(), []);
  });
});

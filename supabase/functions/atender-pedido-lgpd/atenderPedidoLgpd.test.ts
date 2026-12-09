import assert from 'node:assert/strict';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO, usuarioDoCampo } from '@central/dominio/testes';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import type { ServidorDosPedidosLgpd } from '../_compartilhado/pedidosLgpd.ts';
import { definirAtenderPedidoLgpd } from './atenderPedidoLgpd.ts';

const PEDIDO = '0b000000-0000-4000-8000-0000000000e1';
const PRAZO = '2026-12-24T12:00:00.000Z';
const RESUMO = 'Dados pessoais anonimizados';

function servidor(usuario: UsuarioParaAutorizar, aoAtender: () => void = () => undefined): ServidorDosPedidosLgpd {
  return {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ ...usuario, id: usuarioId }),
    registrar: () => Promise.resolve({ ok: true, valor: { pedidoId: PEDIDO, prazoEm: PRAZO } }),
    lerPedido: () =>
      Promise.resolve({
        ok: true,
        valor: { fazendaId: IDS_DO_CAMPO.fazenda, titularId: PEDIDO, tipo: 'exclusao', situacao: 'aberto' },
      }),
    atender: () => {
      aoAtender();
      return Promise.resolve({ ok: true, valor: { pedidoId: PEDIDO, prazoEm: PRAZO, resumo: RESUMO } });
    },
  };
}

function servidorComFalha(codigo: string): ServidorDosPedidosLgpd {
  return {
    ...servidor(usuarioDoCampo('admin')),
    atender: () => Promise.resolve({ ok: false, erro: { codigo } }),
  };
}

function servidorComRegistroRecusado(codigo: string): ServidorDosPedidosLgpd {
  return {
    ...servidor(usuarioDoCampo('admin')),
    registrar: () => Promise.resolve({ ok: false, erro: { codigo } }),
  };
}

Deno.test('E16 · pedido do titular (LGPD)', async (t) => {
  await t.step('quem é da fazenda registra o próprio pedido, que nasce aberto com prazo', async () => {
    const funcao = definirAtenderPedidoLgpd(servidor(usuarioDoCampo('vaqueiro')));
    const { status, corpo } = await chamarFuncao(funcao, {
      acao: 'registrar',
      fazendaId: IDS_DO_CAMPO.fazenda,
      tipo: 'copia',
    });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { pedidoId: PEDIDO, situacao: 'aberto', prazoEm: PRAZO, resumo: '' } });
  });

  await t.step('quem não tem vínculo com a fazenda não registra: 403', async () => {
    const funcao = definirAtenderPedidoLgpd(servidor({ id: IDS_DO_CAMPO.usuario, vinculos: [], equipeMaxima: [] }));
    const { status } = await chamarFuncao(funcao, {
      acao: 'registrar',
      fazendaId: IDS_DO_CAMPO.fazenda,
      tipo: 'copia',
    });
    assert.equal(status, 403);
  });

  await t.step('o admin da fazenda atende e recebe o resumo do que foi anonimizado', async () => {
    let atendeu = 0;
    const funcao = definirAtenderPedidoLgpd(
      servidor(usuarioDoCampo('admin'), () => {
        atendeu += 1;
      }),
    );
    const { status, corpo } = await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO });
    assert.equal(status, 200);
    assert.equal(atendeu, 1);
    assert.equal(JSON.stringify(corpo).includes(RESUMO), true);
  });

  await t.step('o admin que é o próprio titular não atende: 403 e nada é anonimizado', async () => {
    let atendeu = 0;
    const base = servidor(usuarioDoCampo('admin'), () => {
      atendeu += 1;
    });
    const funcao = definirAtenderPedidoLgpd({
      ...base,
      lerPedido: () =>
        Promise.resolve({
          ok: true,
          valor: {
            fazendaId: IDS_DO_CAMPO.fazenda,
            titularId: USUARIO_DE_TESTE.id,
            tipo: 'exclusao',
            situacao: 'aberto',
          },
        }),
    });
    const { status } = await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO });
    assert.equal(status, 403);
    assert.equal(atendeu, 0);
  });

  await t.step('o vaqueiro não atende o pedido de ninguém: 403 e nada é anonimizado', async () => {
    let atendeu = 0;
    const funcao = definirAtenderPedidoLgpd(
      servidor(usuarioDoCampo('vaqueiro'), () => {
        atendeu += 1;
      }),
    );
    const { status } = await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO });
    assert.equal(status, 403);
    assert.equal(atendeu, 0);
  });

  await t.step('cópia ainda indisponível é 409, e o pedido continua aberto', async () => {
    const funcao = definirAtenderPedidoLgpd(servidorComFalha('copia_ainda_indisponivel'));
    const { status } = await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO });
    assert.equal(status, 409);
  });

  await t.step('atender duas vezes é 409 (pedido já atendido)', async () => {
    const funcao = definirAtenderPedidoLgpd(servidorComFalha('pedido_ja_atendido'));
    const { status } = await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO });
    assert.equal(status, 409);
  });

  await t.step('titular da equipe Máxima não registra pedido: 403', async () => {
    const funcao = definirAtenderPedidoLgpd(servidorComRegistroRecusado('titular_invalido'));
    const { status } = await chamarFuncao(funcao, {
      acao: 'registrar',
      fazendaId: IDS_DO_CAMPO.fazenda,
      tipo: 'exclusao',
    });
    assert.equal(status, 403);
  });

  await t.step('entrada inválida e falta de sessão são recusadas', async () => {
    const funcao = definirAtenderPedidoLgpd(servidor(usuarioDoCampo('admin')));
    assert.equal((await chamarFuncao(funcao, { acao: 'inventada' })).status, 400);
    assert.equal((await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO }, '')).status, 401);
  });
});

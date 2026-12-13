import assert from 'node:assert/strict';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO } from '@central/dominio/testes';
import type { NivelDaSessao } from '../_compartilhado/autenticacao.ts';
import { criarRegistrador } from '../_compartilhado/log.ts';
import type { ServidorDosPedidosLgpd } from '../_compartilhado/pedidosLgpd.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirAtenderPedidoLgpd } from './atenderPedidoLgpd.ts';

const PEDIDO = '0b000000-0000-4000-8000-0000000000e2';
const TITULAR = '0b000000-0000-4000-8000-0000000000a9';
const PRAZO = '2026-12-27T12:00:00.000Z';
const RESUMO = 'Atendido pela diretoria da Máxima, porque o titular era o único admin da fazenda.';

const DIRETORIA: UsuarioParaAutorizar = { id: USUARIO_DE_TESTE.id, vinculos: [], equipeMaxima: ['diretoria'] };
const CONSULTOR: UsuarioParaAutorizar = { id: USUARIO_DE_TESTE.id, vinculos: [], equipeMaxima: ['consultor'] };

function servidor(usuario: UsuarioParaAutorizar, atender: ServidorDosPedidosLgpd['atender']): ServidorDosPedidosLgpd {
  return {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ ...usuario, id: usuarioId }),
    registrar: () => Promise.resolve({ ok: true, valor: { pedidoId: PEDIDO, prazoEm: PRAZO } }),
    lerPedido: () =>
      Promise.resolve({
        ok: true,
        valor: { fazendaId: IDS_DO_CAMPO.fazenda, titularId: TITULAR, tipo: 'exclusao', situacao: 'aberto' },
      }),
    atender,
  };
}

function contador() {
  let chamadas = 0;
  const atender: ServidorDosPedidosLgpd['atender'] = (pedidoId) => {
    chamadas += 1;
    return Promise.resolve({ ok: true, valor: { pedidoId, prazoEm: PRAZO, resumo: RESUMO } });
  };
  return { atender, chamadas: () => chamadas };
}

function executarComo(funcao: ReturnType<typeof definirAtenderPedidoLgpd>, nivelDaSessao: NivelDaSessao) {
  const log = criarRegistrador(() => undefined, {
    funcao: funcao.nome,
    requisicaoId: 'r1',
    origem: null,
    versaoApp: null,
    aparelhoId: null,
  });
  return funcao.executar(
    { acao: 'atender', pedidoId: PEDIDO },
    { usuario: { id: USUARIO_DE_TESTE.id, nivelDaSessao }, log },
  );
}

Deno.test(
  'E16.1.1 · a diretoria da Máxima atende o pedido do único admin (política de retenção, D-738, D-740)',
  async (t) => {
    await t.step('a diretoria com segundo fator atende e recebe o resumo do banco', async () => {
      const atendimento = contador();
      const funcao = definirAtenderPedidoLgpd(servidor(DIRETORIA, atendimento.atender));
      const { status, corpo } = await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO });
      assert.equal(status, 200);
      assert.equal(atendimento.chamadas(), 1);
      assert.equal(JSON.stringify(corpo).includes(RESUMO), true);
    });

    await t.step('a diretoria só com a senha (aal1) é recusada antes de anonimizar', async () => {
      const atendimento = contador();
      const funcao = definirAtenderPedidoLgpd(servidor(DIRETORIA, atendimento.atender));
      const resultado = await executarComo(funcao, 'aal1');
      assert.deepEqual(resultado, {
        ok: false,
        erro: { tipo: 'sem_permissao', erros: [{ codigo: 'segundo_fator_pendente' }] },
      });
      assert.equal(atendimento.chamadas(), 0);
    });

    await t.step('quando há outro admin ativo, o banco recusa a diretoria: 403 e nada muda', async () => {
      const funcao = definirAtenderPedidoLgpd(
        servidor(DIRETORIA, () => Promise.resolve({ ok: false, erro: { codigo: 'acao_fora_do_perfil' } })),
      );
      const { status } = await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO });
      assert.equal(status, 403);
    });

    await t.step('outro papel da Máxima (consultor) não atende: 403 e nada é anonimizado', async () => {
      const atendimento = contador();
      const funcao = definirAtenderPedidoLgpd(servidor(CONSULTOR, atendimento.atender));
      const { status } = await chamarFuncao(funcao, { acao: 'atender', pedidoId: PEDIDO });
      assert.equal(status, 403);
      assert.equal(atendimento.chamadas(), 0);
    });
  },
);

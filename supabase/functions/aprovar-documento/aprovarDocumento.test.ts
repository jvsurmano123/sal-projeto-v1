import assert from 'node:assert/strict';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { falha, sucesso } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import {
  ligarAprovacaoDoDocumento,
  type AprovacaoGravada,
  type DependenciasDaAprovacao,
  type DocumentoDaAprovacao,
  type PedidoDaAprovacao,
  type VersaoDaAprovacao,
} from '../_compartilhado/aprovacaoDoDocumento.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';
import {
  chamarFuncao,
  CONSULTOR_RESPONSAVEL,
  FAZENDA,
  FAZENDA_QUE_NAO_EXISTE,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { definirAprovarDocumento } from './aprovarDocumento.ts';

const DOCUMENTO = '0190f3a2-7c4e-7a10-9b1d-00000000a101';
const VERSAO = '0190f3a2-7c4e-7a10-9b1d-00000000a102';
const APROVACAO = '0190f3a2-7c4e-7a10-9b1d-00000000a103';
const PENDENTE: AprovacaoGravada = { id: APROVACAO, situacao: 'pendente', decididoPor: null, decididoEm: null };
const SOLICITAR = {
  fazendaId: FAZENDA,
  tipo: 'carga_suporte',
  ano: null,
  versao: 2,
  acao: 'solicitar',
  comentario: null,
} as const;
const APROVAR = { ...SOLICITAR, acao: 'aprovar', comentario: 'Conferir a Mata 2.' } as const;

type Cenario = {
  readonly perfil?: PerfilDeTeste;
  readonly documento?: DocumentoDaAprovacao | FalhaNaFuncao;
  readonly versao?: VersaoDaAprovacao | FalhaNaFuncao;
  readonly marcar?: FalhaNaFuncao | null;
  readonly gravada?: AprovacaoGravada;
};

function paraResultado<T extends object>(valor: T | FalhaNaFuncao) {
  return 'tipo' in valor ? falha(valor) : sucesso(valor);
}

function montar({ perfil = CONSULTOR_RESPONSAVEL, documento, versao, marcar = null, gravada = PENDENTE }: Cenario) {
  const solicitacoes: PedidoDaAprovacao[] = [];
  const dependencias: DependenciasDaAprovacao = {
    documento: {
      localizar: () => Promise.resolve(paraResultado(documento ?? { id: DOCUMENTO, requerAprovacao: false })),
      marcarRequerAprovacao: () => Promise.resolve(marcar === null ? sucesso(null) : falha(marcar)),
    },
    versao: {
      localizar: () => Promise.resolve(paraResultado(versao ?? { id: VERSAO, numero: 2, estado: 'rascunho' })),
    },
    aprovacoes: {
      solicitar: (pedido) => {
        solicitacoes.push(pedido.pedido);
        return Promise.resolve(sucesso(gravada));
      },
      decidir: () => Promise.resolve(sucesso(gravada)),
    },
    relogio: criarRelogioEmMemoria(instanteDeTeste('2027-01-10T12:00:00-04:00')),
  };
  const servidor = ligarAprovacaoDoDocumento(
    (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    dependencias,
  );
  return { funcao: definirAprovarDocumento(servidor), solicitacoes };
}

Deno.test('T-292 · ENG-103 · aprovar-documento devolve a solicitação gravada', async () => {
  const { funcao, solicitacoes } = montar({});

  const { status, corpo } = await chamarFuncao(funcao, SOLICITAR);

  assert.equal(status, 200);
  assert.deepEqual(corpo, { ok: true, dados: PENDENTE });
  assert.deepEqual(
    solicitacoes.map((pedido) => pedido.acao),
    ['solicitar'],
  );
});

Deno.test('T-292 · ENG-103 · aprovar-documento recusa o pedido antes de gravar', async () => {
  const semFazenda = montar({ documento: falhaNaFuncao('sem_permissao', { codigo: 'documento_inexistente' }) });
  const semSessao = await chamarFuncao(montar({}).funcao, SOLICITAR, '');

  assert.equal((await chamarFuncao(semFazenda.funcao, SOLICITAR)).status, 403);
  assert.equal(semFazenda.solicitacoes.length, 0);
  assert.equal(semSessao.status, 401);
});

Deno.test('T-292 · ENG-103 · aprovar-documento recusa entrada inválida com 400', async () => {
  const { funcao } = montar({});

  assert.equal((await chamarFuncao(funcao, { ...SOLICITAR, acao: 'cancelar' })).status, 400);
  assert.equal((await chamarFuncao(funcao, { ...SOLICITAR, fazendaId: 'sem-uuid' })).status, 400);
});

Deno.test('T-292 · ENG-103 · aprovar-documento só aprova pelo perfil da matriz', async () => {
  const consultor = montar({});
  const gerente = montar({ perfil: GERENTE_DA_FAZENDA });

  assert.equal((await chamarFuncao(consultor.funcao, SOLICITAR)).status, 200);
  assert.equal((await chamarFuncao(gerente.funcao, SOLICITAR)).status, 403);
  assert.equal((await chamarFuncao(gerente.funcao, APROVAR)).status, 200);
});

Deno.test('T-292 · marcar requer aprovação falhou devolve falha e não solicita', async () => {
  const { funcao, solicitacoes } = montar({
    marcar: falhaNaFuncao('defeito', { codigo: 'falha_ao_marcar_o_documento' }),
  });

  const { status } = await chamarFuncao(funcao, SOLICITAR);

  assert.equal(status, 500);
  assert.equal(solicitacoes.length, 0);
});

Deno.test('T-292 · ENG-103 · aprovar-documento sem vínculo com a fazenda devolve 403', async () => {
  const { funcao } = montar({});

  const { status } = await chamarFuncao(funcao, { ...SOLICITAR, fazendaId: FAZENDA_QUE_NAO_EXISTE });

  assert.equal(status, 403);
});

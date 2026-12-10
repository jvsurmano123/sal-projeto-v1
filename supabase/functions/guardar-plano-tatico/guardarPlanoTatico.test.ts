import assert from 'node:assert/strict';
import { fusoDeTeste } from '@central/dominio/testes';
import type { PedidoDeGravacaoDoPlanoTatico, ServidorDoPlanoTatico } from '../_compartilhado/planoTatico.ts';
import {
  chamarFuncao,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA,
  FAZENDA_QUE_NAO_EXISTE,
  LEITURA_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { definirGuardarPlanoTatico } from './guardarPlanoTatico.ts';

const CATEGORIAS = ['c0000000-0000-4000-8000-000000000001'];

const SISTEMAS = [{ id: 'confinamento', nome: 'Confinamento', diasPadrao: 100, capacidade: 500, ativo: true }];

function corpo(parcial: Record<string, unknown> = {}) {
  return {
    fazendaId: FAZENDA,
    ano: 2027,
    acao: 'rascunho',
    periodo: '2027',
    capacidadeDoConfinamento: 500,
    sistemaDoConfinamento: 'confinamento',
    sistemas: SISTEMAS,
    entradas: [
      {
        id: 'e1',
        categoriaId: CATEGORIAS[0],
        sistemaId: 'confinamento',
        data: '2027-01-05',
        cabecas: 300,
        dias: 100,
        situacao: 'planejada',
        cabecasReais: null,
      },
    ],
    meses: [],
    ...parcial,
  };
}

function montar(perfil: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const gravacoes: PedidoDeGravacaoDoPlanoTatico[] = [];
  const servidor: ServidorDoPlanoTatico = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    lerFazenda: (fazendaId) =>
      Promise.resolve(
        fazendaId === FAZENDA_QUE_NAO_EXISTE ? undefined : { id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') },
      ),
    lerCategoriasPermitidas: () => Promise.resolve(CATEGORIAS),
    gravar: (pedido) => {
      gravacoes.push(pedido);
      return Promise.resolve({
        ok: true as const,
        valor: { versao: gravacoes.length, publicada: pedido.acao === 'publicar' },
      });
    },
  };
  return { funcao: definirGuardarPlanoTatico(servidor), gravacoes };
}

Deno.test('D-357 · D-358 · guardar-plano-tatico grava o rascunho e publica para o consultor responsável', async () => {
  for (const acao of ['rascunho', 'publicar'] as const) {
    const { funcao, gravacoes } = montar();
    const { status, corpo: resposta } = await chamarFuncao(funcao, corpo({ acao }));

    assert.equal(status, 200);
    assert.deepEqual(resposta, { ok: true, dados: { versao: 1, publicada: acao === 'publicar' } });
    assert.equal(gravacoes.length, 1);
  }
});

Deno.test('D-358 · guardar-plano-tatico recusa categoria fora da lista, com o motivo', async () => {
  const { funcao, gravacoes } = montar();
  const { status, corpo: resposta } = await chamarFuncao(funcao, {
    ...corpo(),
    entradas: [{ ...corpo().entradas[0], categoriaId: 'c0000000-0000-4000-8000-0000000000ff' }],
  });

  assert.equal(status, 422);
  assert.deepEqual(resposta, { ok: false, erros: [{ codigo: 'categoria_fora_do_padrao' }] });
  assert.equal(gravacoes.length, 0);
});

Deno.test('D-358 · guardar-plano-tatico recusa entrada acima da capacidade, com o motivo', async () => {
  const { funcao, gravacoes } = montar();
  const { status, corpo: resposta } = await chamarFuncao(funcao, {
    ...corpo(),
    entradas: [{ ...corpo().entradas[0], cabecas: 501 }],
  });

  assert.equal(status, 422);
  assert.deepEqual(resposta, { ok: false, erros: [{ codigo: 'entrada_acima_da_capacidade' }] });
  assert.equal(gravacoes.length, 0);
});

Deno.test('D-358 · a permissão é própria do Plano Tático: o secundário só rascunha', async () => {
  const rascunho = montar(CONSULTOR_SECUNDARIO);
  const publicacao = montar(CONSULTOR_SECUNDARIO);

  assert.equal((await chamarFuncao(rascunho.funcao, corpo())).status, 200);
  const publicar = await chamarFuncao(publicacao.funcao, corpo({ acao: 'publicar' }));
  assert.equal(publicar.status, 403);
  assert.deepEqual(publicar.corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  assert.equal(publicacao.gravacoes.length, 0);
});

Deno.test('D-358 · a fazenda só vê: leitura não grava o Plano Tático', async () => {
  const { funcao, gravacoes } = montar(LEITURA_DA_FAZENDA);
  const { status } = await chamarFuncao(funcao, corpo());

  assert.equal(status, 403);
  assert.equal(gravacoes.length, 0);
});

Deno.test('D-357 · sem sessão não grava; fazenda inexistente é sem vínculo', async () => {
  const semSessao = montar();
  const semVinculo = montar();

  assert.equal((await chamarFuncao(semSessao.funcao, corpo(), '')).status, 401);
  const inexistente = await chamarFuncao(semVinculo.funcao, corpo({ fazendaId: FAZENDA_QUE_NAO_EXISTE }));
  assert.equal(inexistente.status, 403);
  assert.deepEqual(inexistente.corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
  assert.equal(semSessao.gravacoes.length + semVinculo.gravacoes.length, 0);
});

Deno.test('D-1026 · a entrada grava o peso médio opcional e recusa peso que não é positivo', async () => {
  const entrada = corpo().entradas[0];
  const comPeso = montar();
  const gravado = await chamarFuncao(comPeso.funcao, corpo({ entradas: [{ ...entrada, pesoMedioKg: 380 }] }));
  assert.equal(gravado.status, 200);
  assert.deepEqual(
    comPeso.gravacoes.flatMap((gravacao) => gravacao.entradas.map((e) => [e.categoriaId, e.pesoMedioKg])),
    [[CATEGORIAS[0], 380]],
  );

  const pesoInvalido = montar();
  const recusado = await chamarFuncao(pesoInvalido.funcao, corpo({ entradas: [{ ...entrada, pesoMedioKg: 0 }] }));
  assert.equal(recusado.status, 400);
  assert.equal(pesoInvalido.gravacoes.length, 0);
});

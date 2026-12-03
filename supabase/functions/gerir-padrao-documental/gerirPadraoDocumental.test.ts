import assert from 'node:assert/strict';
import type { RepositorioDosPadroesDocumentais } from '@central/aplicacao';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { esquemaDaRespostaDoPadraoDocumental, esquemaDeRespostaDaFuncao } from '@central/contratos';
import {
  sucesso,
  type ConteudoDaTrilha,
  type DocumentoDoPadraoDocumental,
  type TipoDePadraoDocumental,
} from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarCasosDeUsoDosPadroesDocumentais } from '../_compartilhado/padroesDocumentais.ts';
import {
  AGORA,
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  DIRETORIA,
  DIRETORIA_TECNICA,
  FUSO_DA_MAXIMA,
  GESTOR,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerirPadraoDocumental } from './gerirPadraoDocumental.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaRespostaDoPadraoDocumental);

const TRILHA: ConteudoDaTrilha = {
  tipo: 'trilha',
  artigos: [{ id: 'a1', titulo: 'Como ler o PBC', trilha: 'Primeiro mês', publico: 'Consultor novo' }],
};

function montar(perfil: PerfilDeTeste) {
  const guardados = new Map<TipoDePadraoDocumental, DocumentoDoPadraoDocumental>();
  const padroes: RepositorioDosPadroesDocumentais = {
    ler: (tipo) => Promise.resolve(sucesso(guardados.get(tipo) ?? null)),
    salvar: (tipo, documento) => {
      guardados.set(tipo, documento);
      return Promise.resolve(sucesso(documento));
    },
  };
  const relogio = criarRelogioEmMemoria(instanteDeTeste(AGORA));
  const funcao = definirGerirPadraoDocumental({
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    casosDeUsoDoAutor: () => ligarCasosDeUsoDosPadroesDocumentais(padroes, relogio),
  });
  return { funcao, guardados };
}

Deno.test('D-047 · D-046 · gerir-padrao-documental grava o rascunho e publica a versão', async (t) => {
  await t.step('diretoria técnica salva o rascunho e publica a v1 no dia de Cuiabá', async () => {
    const { funcao, guardados } = montar(DIRETORIA_TECNICA);

    const salvo = await chamarFuncao(funcao, { acao: 'salvar_rascunho', conteudo: TRILHA });
    assert.equal(salvo.status, 200);
    assert.deepEqual(salvo.corpo, { ok: true, dados: { tipo: 'trilha', versaoVigente: null, baseadoNa: null } });
    assert.equal(esquemaDaResposta.safeParse(salvo.corpo).success, true);

    const publicado = await chamarFuncao(funcao, { acao: 'publicar', tipo: 'trilha', fuso: FUSO_DA_MAXIMA });
    assert.equal(publicado.status, 200);
    assert.deepEqual(publicado.corpo, { ok: true, dados: { tipo: 'trilha', versaoVigente: 1, baseadoNa: null } });
    const documento = guardados.get('trilha');
    const versao = documento?.versoes.at(0);
    assert.deepEqual(versao?.conteudo, TRILHA);
    assert.equal(versao?.vigenteDesde, '2027-01-10');
    assert.equal(documento?.rascunho, null);
  });

  for (const [nome, perfil] of [
    ['consultor', CONSULTOR_DA_FAZENDA],
    ['gestor', GESTOR],
    ['diretoria', DIRETORIA],
  ] as const) {
    await t.step(`${nome} não edita nem publica padrão: 403 e nada gravado`, async () => {
      const { funcao, guardados } = montar(perfil);

      const salvo = await chamarFuncao(funcao, { acao: 'salvar_rascunho', conteudo: TRILHA });
      const publicado = await chamarFuncao(funcao, { acao: 'publicar', tipo: 'trilha', fuso: FUSO_DA_MAXIMA });

      assert.equal(salvo.status, 403);
      assert.equal(publicado.status, 403);
      assert.equal(guardados.size, 0);
    });
  }

  await t.step('rascunho inválido não publica: a resposta diz o motivo e nenhuma versão nasce', async () => {
    const { funcao, guardados } = montar(DIRETORIA_TECNICA);
    await chamarFuncao(funcao, { acao: 'salvar_rascunho', conteudo: { tipo: 'trilha', artigos: [] } });

    const publicado = await chamarFuncao(funcao, { acao: 'publicar', tipo: 'trilha', fuso: FUSO_DA_MAXIMA });

    assert.equal(publicado.status, 422);
    assert.deepEqual(guardados.get('trilha')?.versoes, []);
  });

  await t.step('conteúdo fora do formato: 400 antes de chamar o caso de uso', async () => {
    const { funcao, guardados } = montar(DIRETORIA_TECNICA);

    const salvo = await chamarFuncao(funcao, { acao: 'salvar_rascunho', conteudo: { tipo: 'trilha' } });

    assert.equal(salvo.status, 400);
    assert.equal(guardados.size, 0);
  });
});

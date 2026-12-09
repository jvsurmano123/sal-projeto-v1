import assert from 'node:assert/strict';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { esquemaDaRespostaDoPadraoDeTabela, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { instanteDeTeste } from '@central/dominio/testes';
import { sucesso } from '@central/dominio';
import {
  AGORA,
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  DIRETORIA_TECNICA,
  FUSO_DA_MAXIMA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerirPadraoDeTabela } from './gerirPadraoDeTabela.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaRespostaDoPadraoDeTabela);

const CATEGORIAS = {
  tipo: 'categorias' as const,
  categorias: [
    {
      codigo: 'vaca',
      nome: 'Vaca',
      sexo: 'femea' as const,
      uaReferencia: 1,
      classeTamanhoLote: 'novilhas_vacas' as const,
      tecnica: false,
    },
  ],
};

function montar(perfil: PerfilDeTeste) {
  const publicados: Array<{ readonly tipo: string; readonly numero: number; readonly autorId: string }> = [];
  const servidor = {
    lerUsuarioParaAutorizar: (usuarioId: string) => Promise.resolve({ id: usuarioId, ...perfil }),
    repositorio: {
      proximoNumero: () => Promise.resolve(sucesso(3)),
      publicar: (pedido: { readonly tipo: string; readonly numero: number; readonly autorId: string }) => {
        publicados.push(pedido);
        return Promise.resolve(sucesso(null));
      },
    },
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
  };
  return { funcao: definirGerirPadraoDeTabela(servidor), publicados };
}

Deno.test('D-929 · gerir-padrao-de-tabela publica uma versão nova de categorias, raças e causas', async (t) => {
  await t.step('a diretoria técnica publica a v3 de categorias', async () => {
    const { funcao, publicados } = montar(DIRETORIA_TECNICA);
    const resposta = await chamarFuncao(funcao, { tipo: 'categorias', conteudo: CATEGORIAS, fuso: FUSO_DA_MAXIMA });

    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.corpo, { ok: true, dados: { tipo: 'categorias', versaoVigente: 3 } });
    assert.equal(esquemaDaResposta.safeParse(resposta.corpo).success, true);
    assert.deepEqual(
      publicados.map((publicado) => `${publicado.tipo}:${String(publicado.numero)}`),
      ['categorias:3'],
    );
  });

  await t.step('consultor não publica padrão: 403 e nada gravado', async () => {
    const { funcao, publicados } = montar(CONSULTOR_DA_FAZENDA);
    const resposta = await chamarFuncao(funcao, { tipo: 'categorias', conteudo: CATEGORIAS, fuso: FUSO_DA_MAXIMA });

    assert.equal(resposta.status, 403);
    assert.deepEqual(publicados, []);
  });

  await t.step('conteúdo de outro tipo é recusado antes de publicar', async () => {
    const { funcao, publicados } = montar(DIRETORIA_TECNICA);
    const resposta = await chamarFuncao(funcao, { tipo: 'racas', conteudo: CATEGORIAS, fuso: FUSO_DA_MAXIMA });

    assert.equal(resposta.status, 400);
    assert.deepEqual(publicados, []);
  });
});

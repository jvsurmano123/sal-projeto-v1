import assert from 'node:assert/strict';
import { esquemaDaRespostaDoPadraoDeTabela, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { sucesso } from '@central/dominio';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  DIRETORIA_TECNICA,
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
  const publicados: Array<{
    readonly tipo: string;
    readonly autorId: string;
    readonly chaveDePedido: string | undefined;
  }> = [];
  const servidor = {
    lerUsuarioParaAutorizar: (usuarioId: string) => Promise.resolve({ id: usuarioId, ...perfil }),
    repositorio: {
      publicar: (pedido: { readonly tipo: string; readonly autorId: string; readonly chaveDePedido?: string }) => {
        publicados.push({
          tipo: pedido.tipo,
          autorId: pedido.autorId,
          chaveDePedido: pedido.chaveDePedido,
        });
        return Promise.resolve(sucesso(3));
      },
    },
  };
  return { funcao: definirGerirPadraoDeTabela(servidor), publicados };
}

Deno.test('D-929 · gerir-padrao-de-tabela publica uma versão nova de categorias, raças e causas', async (t) => {
  await t.step('a diretoria técnica publica a v3 de categorias', async () => {
    const { funcao, publicados } = montar(DIRETORIA_TECNICA);
    const resposta = await chamarFuncao(funcao, { tipo: 'categorias', conteudo: CATEGORIAS, chaveDePedido: 'req-1' });

    assert.equal(resposta.status, 200);
    assert.deepEqual(resposta.corpo, { ok: true, dados: { tipo: 'categorias', versaoVigente: 3 } });
    assert.equal(esquemaDaResposta.safeParse(resposta.corpo).success, true);
    assert.deepEqual(
      publicados.map((publicado) => `${publicado.tipo}:${publicado.chaveDePedido ?? 'sem chave'}`),
      ['categorias:req-1'],
    );
  });

  await t.step('consultor não publica padrão: 403 e nada gravado', async () => {
    const { funcao, publicados } = montar(CONSULTOR_DA_FAZENDA);
    const resposta = await chamarFuncao(funcao, { tipo: 'categorias', conteudo: CATEGORIAS, chaveDePedido: 'req-1' });

    assert.equal(resposta.status, 403);
    assert.deepEqual(publicados, []);
  });

  await t.step('conteúdo de outro tipo é recusado antes de publicar', async () => {
    const { funcao, publicados } = montar(DIRETORIA_TECNICA);
    const resposta = await chamarFuncao(funcao, { tipo: 'racas', conteudo: CATEGORIAS });

    assert.equal(resposta.status, 400);
    assert.deepEqual(publicados, []);
  });
});

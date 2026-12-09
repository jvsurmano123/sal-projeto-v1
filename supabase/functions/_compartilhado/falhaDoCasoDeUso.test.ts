import assert from 'node:assert/strict';
import { falhaDoCasoDeUso, type ErroDoCasoDeUso } from './falhaDoCasoDeUso.ts';

function falhaDe(erro: ErroDoCasoDeUso & Readonly<Record<string, unknown>>) {
  return falhaDoCasoDeUso(erro);
}

Deno.test('ENG-156 · #344 · o erro do caso de uso vira a falha da function com o status coerente', async (t) => {
  await t.step('D-714 · recusa da autorização é 403 sem_permissao, com o código da recusa', () => {
    for (const codigo of ['sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil', 'retiro_fora_do_escopo']) {
      assert.deepEqual(falhaDe({ codigo, acao: 'ajustar_padrao_da_fazenda', fazendaId: 'f' }), {
        tipo: 'sem_permissao',
        erros: [{ codigo }],
      });
    }
    assert.deepEqual(falhaDe({ codigo: 'acao_fora_do_papel_na_equipe', acao: 'publicar_padroes_maxima' }), {
      tipo: 'sem_permissao',
      erros: [{ codigo: 'acao_fora_do_papel_na_equipe' }],
    });
  });

  await t.step('falha de conexão com o banco é 500 defeito_interno, sem detalhe', () => {
    assert.deepEqual(falhaDe({ codigo: 'sem_conexao' }), {
      tipo: 'defeito',
      erros: [{ codigo: 'defeito_interno' }],
    });
    assert.deepEqual(falhaDe({ codigo: 'falha_no_servidor' }), {
      tipo: 'defeito',
      erros: [{ codigo: 'defeito_interno' }],
    });
  });

  await t.step('ENG-090 · chave reutilizada com outro conteúdo é 409 chave_reutilizada', () => {
    assert.deepEqual(falhaDe({ codigo: 'chave_reutilizada' }), {
      tipo: 'conflito_de_versao',
      erros: [{ codigo: 'chave_reutilizada' }],
    });
  });

  await t.step('erro de regra é 422 com o campo, a classe ou o grupo que falhou', () => {
    assert.deepEqual(falhaDe({ codigo: 'campo_nao_ajustavel', campo: 'materiaSecaDaSilagem' }), {
      tipo: 'regra',
      erros: [{ codigo: 'campo_nao_ajustavel', campo: 'materiaSecaDaSilagem' }],
    });
    assert.deepEqual(falhaDe({ codigo: 'tamanho_maximo_de_lote_invalido', classe: 'garrotes', informado: 0 }), {
      tipo: 'regra',
      erros: [{ codigo: 'tamanho_maximo_de_lote_invalido', campo: 'garrotes' }],
    });
  });

  await t.step('senha fraca é 400 com o campo novaSenha', () => {
    assert.deepEqual(falhaDe({ codigo: 'senha_fraca' }), {
      tipo: 'entrada_invalida',
      erros: [{ codigo: 'senha_fraca', campo: 'novaSenha' }],
    });
  });

  await t.step('conteúdo inválido na publicação leva o motivo no detalhe e o campo do motivo', () => {
    const erro = {
      codigo: 'conteudo_invalido',
      motivo: { codigo: 'curva_de_ganho_invalida', grupo: 'RP', motivo: { codigo: 'curva_de_ganho_nao_soma_1' } },
    };

    assert.deepEqual(falhaDe(erro), {
      tipo: 'regra',
      erros: [{ codigo: 'conteudo_invalido', campo: 'RP', detalhe: 'curva_de_ganho_invalida' }],
    });
  });

  await t.step('ajuste local sem justificativa é regra (422), não falta de permissão', () => {
    const recusa = { codigo: 'ajuste_local_sem_justificativa', acao: 'ajustar_padrao_da_fazenda', fazendaId: 'f' };

    assert.deepEqual(falhaDe(recusa), {
      tipo: 'regra',
      erros: [{ codigo: 'ajuste_local_sem_justificativa' }],
    });
  });
});

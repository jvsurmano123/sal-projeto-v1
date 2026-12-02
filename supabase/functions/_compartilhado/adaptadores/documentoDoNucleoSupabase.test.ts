import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { ConflitoDeVersaoNoBanco, PublicacaoRecusadaNoBanco } from '../errosDaGravacao.ts';
import { documentoDasLinhas, type LinhaDaVersao } from './documentoDoNucleoSupabase.ts';
import { exigirGravacao } from './gravacaoDoDocumentoSupabase.ts';

const PUBLICADA: LinhaDaVersao = {
  id: 'versao-1',
  numero: 1,
  estado: 'publicada',
  vigente_desde: '2027-01-10',
  padrao_versoes: { forrageiras: 4, parametros_manejo: 2, categorias: 1 },
  regra_versao: '1.0.0',
  publicado_por: 'autor-1',
  entrada: { epoca: 'seca' },
};

const RASCUNHO: LinhaDaVersao = {
  id: 'versao-2',
  numero: 2,
  estado: 'rascunho',
  vigente_desde: null,
  padrao_versoes: {},
  regra_versao: null,
  publicado_por: null,
  entrada: { epoca: 'aguas' },
};

Deno.test('D-724 · D-722 · versões do documento do núcleo lidas do banco', async (t) => {
  await t.step('a vigente é a publicada de maior número, com vigência, padrões e regra usados', () => {
    const lido = documentoDasLinhas([RASCUNHO, PUBLICADA, { ...PUBLICADA, id: 'versao-0', numero: 0 }]);

    assert.deepEqual(lido.vigente, {
      cabecalho: {
        id: 'versao-1',
        numero: 1,
        vigenteDesde: '2027-01-10',
        versoesUsadas: {
          padroes: [
            { tipo: 'forrageiras', numero: 4 },
            { tipo: 'parametros_manejo', numero: 2 },
            { tipo: 'categorias', numero: 1 },
          ],
          regra: 1,
        },
      },
      entrada: { epoca: 'seca' },
      publicadoPor: 'autor-1',
    });
    assert.deepEqual(lido.rascunho, { numero: 2, entrada: { epoca: 'aguas' } });
  });

  await t.step('rascunho gravado fora das funções, sem entrada, não conta como rascunho do servidor', () => {
    assert.equal(documentoDasLinhas([PUBLICADA, { ...RASCUNHO, entrada: null }]).rascunho, undefined);
  });

  await t.step('versão publicada com padrão desconhecido ou sem vigência é defeito', () => {
    assert.throws(() => documentoDasLinhas([{ ...PUBLICADA, padrao_versoes: { chuva: 1 } }]), ErroInterno);
    assert.throws(() => documentoDasLinhas([{ ...PUBLICADA, vigente_desde: null }]), ErroInterno);
  });

  await t.step('D-724 · conflito de serialização do banco vira conflito de versão; o resto é defeito', () => {
    assert.doesNotThrow(() => {
      exigirGravacao(null, 'publicar');
    });
    assert.throws(() => {
      exigirGravacao({ code: '40001', message: 'não é a próxima' }, 'publicar');
    }, ConflitoDeVersaoNoBanco);
    assert.throws(() => {
      exigirGravacao({ code: '23503', message: 'fk' }, 'publicar');
    }, ErroInterno);
  });

  await t.step(
    'D-171 · D-208 · aprovação pendente, trava de outra pessoa e documento inexistente recusam a publicação',
    () => {
      for (const [code, message, motivo] of [
        ['P0001', 'documento_requer_aprovacao', 'documento_requer_aprovacao'],
        ['55P03', 'documento_travado', 'documento_travado'],
        ['P0002', 'documento não existe', 'documento_nao_encontrado'],
      ] as const) {
        assert.throws(
          () => {
            exigirGravacao({ code, message }, 'publicar');
          },
          (erro: unknown) => erro instanceof PublicacaoRecusadaNoBanco && erro.motivo === motivo,
        );
      }
    },
  );
});

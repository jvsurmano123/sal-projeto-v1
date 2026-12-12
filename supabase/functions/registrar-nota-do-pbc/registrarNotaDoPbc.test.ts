import assert from 'node:assert/strict';
import type { NotaDoPbcGravada, NotaDoPbcParaGravar } from '@central/aplicacao';
import { esquemaDaNotaDoPbcRegistrada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { CONSULTOR_SEM_VINCULO } from '../_compartilhado/testes/cadastroEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { ligarNotasDoPbc } from '../_compartilhado/pbc.ts';
import { definirRegistrarNotaDoPbc } from './registrarNotaDoPbc.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e121';
const REGISTRADA_EM = '2026-12-10T12:00:00.000Z';

const PEDIDO = {
  chave: CHAVE,
  fazendaId: FAZENDA_DA_CARTEIRA,
  indicador: 'lotacao',
  texto: 'Lotação voltou para a meta depois da vedação.',
  visibilidade: 'privada',
};

function montar(perfil: PerfilDeTeste) {
  const gravadas = new Map<string, NotaDoPbcParaGravar>();
  const servidor = ligarNotasDoPbc((usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }), {
    registrarNotaDoPbc: (nota) => {
      const anterior = gravadas.get(nota.chave);
      if (anterior !== undefined && JSON.stringify(anterior) !== JSON.stringify(nota)) {
        return Promise.resolve(falha({ codigo: 'chave_reutilizada' as const }));
      }
      gravadas.set(nota.chave, nota);
      const gravada: NotaDoPbcGravada = {
        id: nota.chave,
        fazendaId: nota.fazendaId,
        indicador: nota.indicador,
        texto: nota.texto,
        visibilidade: nota.visibilidade,
        autor: 'Consultora de Teste',
        registradaEm: REGISTRADA_EM,
      };
      return Promise.resolve(sucesso(gravada));
    },
  });
  return { funcao: definirRegistrarNotaDoPbc(servidor), gravadas: () => [...gravadas.values()] };
}

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaNotaDoPbcRegistrada);

Deno.test('D-165 · registrar-nota-do-pbc grava a nota pública ou privada da equipe Máxima', async (t) => {
  await t.step('a consultora vinculada grava: 200 com a nota, a autora e o instante', async () => {
    const { funcao, gravadas } = montar(CONSULTOR_DA_FAZENDA);
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        id: CHAVE,
        fazendaId: FAZENDA_DA_CARTEIRA,
        indicador: 'lotacao',
        texto: 'Lotação voltou para a meta depois da vedação.',
        visibilidade: 'privada',
        autor: 'Consultora de Teste',
        registradaEm: REGISTRADA_EM,
      },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(gravadas().length, 1);
  });

  await t.step('D-162 · quem é da fazenda (gerente) não escreve nota: 403 e nada gravado', async () => {
    const { funcao, gravadas } = montar(GERENTE_DA_FAZENDA);
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
    assert.deepEqual(gravadas(), []);
  });

  await t.step('D-715 · consultor sem vínculo com a fazenda: 403 e nada gravado', async () => {
    const { funcao, gravadas } = montar(CONSULTOR_SEM_VINCULO);
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
    assert.deepEqual(gravadas(), []);
  });

  await t.step('visibilidade desconhecida ou texto vazio: 400 e nada gravado', async () => {
    const { funcao, gravadas } = montar(CONSULTOR_DA_FAZENDA);
    assert.equal((await chamarFuncao(funcao, { ...PEDIDO, visibilidade: 'interna' })).status, 400);
    assert.equal((await chamarFuncao(funcao, { ...PEDIDO, texto: '   ' })).status, 400);
    assert.deepEqual(gravadas(), []);
  });

  await t.step('ENG-090 · a mesma chave com outro texto: 409 chave_reutilizada', async () => {
    const { funcao } = montar(CONSULTOR_DA_FAZENDA);
    await chamarFuncao(funcao, PEDIDO);
    const { status, corpo } = await chamarFuncao(funcao, { ...PEDIDO, texto: 'Outro texto.' });
    assert.equal(status, 409);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'chave_reutilizada' }] });
  });

  await t.step('sem sessão: 401', async () => {
    const { funcao, gravadas } = montar(CONSULTOR_DA_FAZENDA);
    assert.equal((await chamarFuncao(funcao, PEDIDO, '')).status, 401);
    assert.deepEqual(gravadas(), []);
  });
});

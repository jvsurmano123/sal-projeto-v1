import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoDocumentoEntregue } from '@central/contratos';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import {
  criarArquivoDeEntregasEmMemoria,
  criarGeradorDoPdfEmMemoria,
  criarLeitorDaVersaoParaEntregaEmMemoria,
} from '@central/aplicacao/testes/entregaEmMemoria.ts';
import { VERSAO_DA_LOTACAO_PUBLICADA } from '@central/aplicacao/testes/entregaExemplo.ts';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarEntregasDeDocumentos } from '../_compartilhado/entregasDeDocumentos.ts';
import {
  chamarFuncao,
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { definirEntregarDocumento } from './entregarDocumento.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoDocumentoEntregue);
const ID_DA_ENTREGA = '0190f3a2-7c4e-7a10-9b1d-00000000e001';
const CHAVE = { fazendaId: FAZENDA, tipo: 'carga_suporte', ano: null } as const;
const PREVIA = {
  tipo: 'carga_suporte',
  fazendaId: FAZENDA,
  versao: 2,
  modo: 'previa',
  comentario: null,
  entregaId: null,
};
const ENTREGA = { ...PREVIA, modo: 'entrega', comentario: 'Conferir a Mata 2 na visita.', entregaId: ID_DA_ENTREGA };

function montarFuncao(perfil: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const arquivo = criarArquivoDeEntregasEmMemoria();
  const servidor = ligarEntregasDeDocumentos((id) => Promise.resolve({ id, ...perfil }), {
    versoes: criarLeitorDaVersaoParaEntregaEmMemoria([
      { chave: { ...CHAVE, numero: 2 }, lida: { situacao: 'publicada', versao: VERSAO_DA_LOTACAO_PUBLICADA } },
      { chave: { ...CHAVE, numero: 3 }, lida: { situacao: 'nao_publicada' } },
    ]),
    pdf: criarGeradorDoPdfEmMemoria(),
    arquivo,
    relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-01T18:32:00Z')),
  });
  return { funcao: definirEntregarDocumento(servidor), arquivo };
}

Deno.test('T-293 · ENG-103 · entregar-documento devolve a prévia em PDF sem registrar entrega', async () => {
  const { funcao, arquivo } = montarFuncao(CONSULTOR_SECUNDARIO);

  const { status, corpo } = await chamarFuncao(funcao, PREVIA);

  const lida = esquemaDaResposta.parse(corpo);
  assert.equal(status, 200);
  assert.ok(lida.ok && lida.dados.modo === 'previa');
  assert.equal(atob(lida.dados.pdfEmBase64), '%PDF versao 2');
  assert.equal(arquivo.registradas.length, 0);
});

Deno.test('D-172 · D-175 · entregar-documento guarda o PDF da versão publicada e responde onde baixar', async () => {
  const { funcao, arquivo } = montarFuncao();

  const { status, corpo } = await chamarFuncao(funcao, ENTREGA);

  assert.equal(status, 200);
  assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
  const [registrada] = arquivo.registradas;
  assert.deepEqual(corpo, {
    ok: true,
    dados: {
      modo: 'entrega',
      entregaId: ID_DA_ENTREGA,
      caminho: `${FAZENDA}/${ID_DA_ENTREGA}.pdf`,
      sha256: '0'.repeat(64),
      bytes: registrada?.pdf.length,
      entregueEm: '2026-12-01T18:32:00.000Z',
    },
  });
  assert.equal(new TextDecoder().decode(registrada?.pdf), '%PDF versao 2');
  assert.equal(registrada?.entrega.comentario, 'Conferir a Mata 2 na visita.');
});

Deno.test(
  'ENG-090 · ENG-103 · repetir a entrega com a mesma chave devolve a mesma resposta e não grava de novo',
  async () => {
    const { funcao, arquivo } = montarFuncao();

    const primeira = await chamarFuncao(funcao, ENTREGA);
    const repetida = await chamarFuncao(funcao, ENTREGA);

    assert.equal(repetida.status, 200);
    assert.deepEqual(repetida.corpo, primeira.corpo);
    assert.equal(arquivo.registradas.length, 1);
  },
);

Deno.test('D-724 · entregar-documento recusa rascunho com 422 e não guarda nada', async () => {
  const { funcao, arquivo } = montarFuncao();

  const { status, corpo } = await chamarFuncao(funcao, { ...ENTREGA, versao: 3 });

  assert.equal(status, 422);
  assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'versao_nao_publicada' }] });
  assert.equal(arquivo.registradas.length, 0);
});

Deno.test('D-714 · D-302 · ENG-171 · entregar-documento confere sessão, entrada e permissão', async (t) => {
  await t.step('sem sessão: 401', async () => {
    const { status } = await chamarFuncao(montarFuncao().funcao, ENTREGA, '');
    assert.equal(status, 401);
  });

  await t.step('versão ausente, modo desconhecido ou comentário em branco: 400', async () => {
    const { funcao } = montarFuncao();
    for (const corpo of [
      { ...ENTREGA, versao: undefined },
      { ...ENTREGA, modo: 'link_com_validade' },
      { ...ENTREGA, comentario: '   ' },
      { ...ENTREGA, ano: 2027 },
      { ...ENTREGA, entregaId: null },
      { ...ENTREGA, entregaId: 'nao-e-uuid' },
    ]) {
      assert.equal((await chamarFuncao(funcao, corpo)).status, 400);
    }
  });

  await t.step('consultor secundário não entrega: 403', async () => {
    const { status, corpo } = await chamarFuncao(montarFuncao(CONSULTOR_SECUNDARIO).funcao, ENTREGA);
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  });

  await t.step('consultor de outra fazenda não vê nem a prévia: 403', async () => {
    const { status } = await chamarFuncao(montarFuncao(CONSULTOR_DE_OUTRA_FAZENDA).funcao, PREVIA);
    assert.equal(status, 403);
  });
});

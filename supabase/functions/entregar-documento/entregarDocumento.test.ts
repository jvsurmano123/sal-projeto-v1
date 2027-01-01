import assert from 'node:assert/strict';
import { esquemaDasFontesDoRelatorio, esquemaDeRespostaDaFuncao, esquemaDoDocumentoEntregue } from '@central/contratos';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import {
  criarArquivoDeEntregasEmMemoria,
  criarGeradorDeIdsFixosEmMemoria,
  criarGeradorDoPdfEmMemoria,
  criarLeitorDaVersaoParaEntregaEmMemoria,
} from '@central/aplicacao/testes/entregaEmMemoria.ts';
import { VERSAO_DA_LOTACAO_PUBLICADA } from '@central/aplicacao/testes/entregaExemplo.ts';
import type { EntregaDoRelatorioMontado } from '@central/aplicacao';
import { marcaDaConferencia, montarRelatorio, sucesso } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarEntregasDeDocumentos } from '../_compartilhado/entregasDeDocumentos.ts';
import {
  chamarFuncao,
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  DONO_DA_FAZENDA,
  FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { FAZENDA_NO_PDF, fontesNoBanco, VISITA_NO_BANCO } from '../_compartilhado/testes/relatorioMontadoDeTeste.ts';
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

const VISITA_SEM_CHECKOUT = '0190f3a2-7c4e-7a10-9b1d-00000000b002';
const RELATORIO = {
  tipo: 'relatorio_visita',
  fazendaId: FAZENDA,
  visitaId: VISITA_NO_BANCO.id,
  modo: 'entrega',
  comentario: 'Conferir o cocho da Mata 2.',
  entregaId: ID_DA_ENTREGA,
};

function lerFontes({ visitaId }: { readonly visitaId: string }) {
  const semSaida = { situacao: 'em_andamento', checkout_em: null };
  const visita = { ...VISITA_NO_BANCO, id: visitaId, ...(visitaId === VISITA_SEM_CHECKOUT ? semSaida : {}) };
  return Promise.resolve({
    lido: esquemaDasFontesDoRelatorio.parse(fontesNoBanco({ visita })),
    fazenda: FAZENDA_NO_PDF,
  });
}

function dependenciasDoRelatorio() {
  const registradas: EntregaDoRelatorioMontado[] = [];
  const comArquivo = (entrega: EntregaDoRelatorioMontado) => ({
    ...entrega,
    arquivo: { caminho: `${entrega.fazendaId}/${entrega.id}.pdf`, sha256: '0'.repeat(64), bytes: 13 },
  });
  return {
    registradas,
    fontes: { lerFontes },
    fotos: { abrir: () => Promise.resolve([]) },
    pdf: { gerar: () => Promise.resolve(new TextEncoder().encode('%PDF relatorio')) },
    relatorios: {
      ultima: () => Promise.resolve(registradas.map(comArquivo).at(-1)),
      registrar: (entrega: EntregaDoRelatorioMontado) => {
        registradas.push(entrega);
        return Promise.resolve(sucesso(comArquivo(entrega)));
      },
    },
    ids: criarGeradorDeIdsFixosEmMemoria([
      '0190f3a2-7c4e-7a10-9b1d-00000000d201',
      '0190f3a2-7c4e-7a10-9b1d-00000000d202',
    ]),
    relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-05T13:00:00Z')),
  };
}

function montarFuncao(perfil: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const arquivo = criarArquivoDeEntregasEmMemoria();
  const relatorio = dependenciasDoRelatorio();
  const servidor = ligarEntregasDeDocumentos(
    (id) => Promise.resolve({ id, ...perfil }),
    {
      versoes: criarLeitorDaVersaoParaEntregaEmMemoria([
        { chave: { ...CHAVE, numero: 2 }, lida: { situacao: 'publicada', versao: VERSAO_DA_LOTACAO_PUBLICADA } },
        { chave: { ...CHAVE, numero: 3 }, lida: { situacao: 'nao_publicada' } },
      ]),
      pdf: criarGeradorDoPdfEmMemoria(),
      arquivo,
      relogio: criarRelogioEmMemoria(instanteDeTeste('2026-12-01T18:32:00Z')),
    },
    relatorio,
  );
  return { funcao: definirEntregarDocumento(servidor), arquivo, registradas: relatorio.registradas };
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

Deno.test('T-105 · D-317 · entregar-documento entrega o relatório da visita concluída em PDF', async () => {
  const { funcao, registradas } = montarFuncao();

  const { status, corpo } = await chamarFuncao(funcao, RELATORIO);

  assert.equal(status, 200);
  assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
  const [registrada, ...outras] = registradas;
  assert.ok(registrada);
  assert.equal(outras.length, 0);
  assert.equal(registrada.numero, 1);
  assert.equal(registrada.comentario, 'Conferir o cocho da Mata 2.');
  assert.equal(registrada.relatorio.resumo, VISITA_NO_BANCO.relatorio);
});

Deno.test('SAA-267 · relatório diferente do conferido volta com 409 e não registra entrega', async () => {
  const { funcao, registradas } = montarFuncao();
  const conferido = marcaDaConferencia(
    montarRelatorio({ ...esquemaDasFontesDoRelatorio.parse(fontesNoBanco()).fontes, hoje: '2026-12-05' }),
  );

  const { status, corpo } = await chamarFuncao(funcao, { ...RELATORIO, conferido: `${conferido}-antes` });
  assert.equal(status, 409);
  assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'relatorio_mudou' }] });
  assert.equal(registradas.length, 0);

  assert.equal((await chamarFuncao(funcao, { ...RELATORIO, conferido })).status, 200);
  assert.equal(registradas.length, 1);
});

Deno.test('T-105 · entregar-documento recusa o relatório de visita sem check-out com 422', async () => {
  const { funcao, registradas } = montarFuncao();

  const { status, corpo } = await chamarFuncao(funcao, { ...RELATORIO, visitaId: VISITA_SEM_CHECKOUT });

  assert.equal(status, 422);
  assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'visita_sem_checkout' }] });
  assert.equal(registradas.length, 0);
});

Deno.test('T-105 · o pedido do relatório não leva versão, e o dono não entrega o relatório', async (t) => {
  await t.step('versão no pedido do relatório: 400', async () => {
    const { status } = await chamarFuncao(montarFuncao().funcao, { ...RELATORIO, versao: 1 });
    assert.equal(status, 400);
  });

  await t.step('dono da fazenda: 403', async () => {
    const { status } = await chamarFuncao(montarFuncao(DONO_DA_FAZENDA).funcao, RELATORIO);
    assert.equal(status, 403);
  });

  await t.step('SAA-267 · o consultor secundário vê a prévia e não entrega', async () => {
    const { funcao, registradas } = montarFuncao(CONSULTOR_SECUNDARIO);
    const previa = await chamarFuncao(funcao, { ...RELATORIO, modo: 'previa', entregaId: null });
    assert.equal(previa.status, 200);
    assert.equal((await chamarFuncao(funcao, RELATORIO)).status, 403);
    assert.equal(registradas.length, 0);
  });
});

Deno.test('T-293 · o fechamento é aceito na entrada, mas responde 422 tipo_sem_pdf', async () => {
  const { funcao, arquivo } = montarFuncao();

  const { status, corpo } = await chamarFuncao(funcao, { ...ENTREGA, tipo: 'fechamento_consumo', ano: 2026 });

  assert.equal(status, 422);
  assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'tipo_sem_pdf' }] });
  assert.equal(arquivo.registradas.length, 0);
});

import assert from 'node:assert/strict';
import {
  esquemaDaGeracaoDoDocumentoDeDespesas,
  esquemaDeRespostaDaFuncao,
  type DocumentoDeDespesasGerado,
  type GeracaoDoDocumentoDeDespesas,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { montarDespesasEmMemoria } from '../_compartilhado/testes/despesasEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerarDocumentoDeDespesas } from './gerarDocumentoDeDespesas.ts';

const CLIENTE = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const DOCUMENTO: DocumentoDeDespesasGerado = {
  documentoId: '0190f3a2-7c4e-7a10-9b1d-0000000000f1',
  caminho: 'reembolso/0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70/2027-01-0190f3a2-7c4e-7a10-9b1d-0000000000f1.pdf',
  sha256: 'a'.repeat(64),
  bytes: 2048,
  competencia: '2027-01-01',
};
const VAZIO: GeracaoDoDocumentoDeDespesas = { itens: [], documentoId: null };
const esquema = esquemaDeRespostaDaFuncao(esquemaDaGeracaoDoDocumentoDeDespesas);

function montar(comportamento: Parameters<typeof montarDespesasEmMemoria>[0]) {
  const cenario = montarDespesasEmMemoria(comportamento);
  return { ...cenario, funcao: definirGerarDocumentoDeDespesas(cenario.servidor) };
}

const comDocumento = (documento: DocumentoDeDespesasGerado) => () =>
  Promise.resolve<Resultado<DocumentoDeDespesasGerado, { codigo: string }>>(sucesso(documento));

Deno.test('E3 · gerar-documento-de-despesas monta o reembolso e o extrato', async (t) => {
  await t.step('reembolso do mês devolve o documento gerado', async () => {
    const { funcao, chamadas } = montar({ gerarReembolso: comDocumento(DOCUMENTO) });
    const { status, corpo } = await chamarFuncao(funcao, { tipo: 'reembolso', competencia: '2027-01-15' });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: DOCUMENTO });
    assert.equal(esquema.safeParse(corpo).success, true);
    assert.deepEqual(chamadas.reembolsos, [
      { usuarioId: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70', competencia: '2027-01-15' },
    ]);
  });

  await t.step('extrato sem parte repassada: nada é gerado', async () => {
    const { funcao, chamadas } = montar({
      gerarExtrato: () => Promise.resolve(sucesso(VAZIO)),
    });
    const { status, corpo } = await chamarFuncao(funcao, {
      tipo: 'extrato',
      competencia: '2027-01-15',
      clienteId: CLIENTE,
    });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: VAZIO });
    assert.equal(esquema.safeParse(corpo).success, true);
    assert.deepEqual(chamadas.extratos, [
      {
        usuarioId: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70',
        clienteId: CLIENTE,
        competencia: '2027-01-15',
      },
    ]);
  });

  await t.step('extrato exige o cliente: 400', async () => {
    const { funcao } = montar({});
    const { status } = await chamarFuncao(funcao, { tipo: 'extrato', competencia: '2027-01-15' });
    assert.equal(status, 400);
  });

  await t.step('mês sem despesa aprovada: 422', async () => {
    const { funcao } = montar({
      gerarReembolso: () => Promise.resolve(falha({ codigo: 'sem_despesa_aprovada' })),
    });
    const { status } = await chamarFuncao(funcao, { tipo: 'reembolso', competencia: '2027-01-15' });
    assert.equal(status, 422);
  });
});

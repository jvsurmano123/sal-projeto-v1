import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoExtratoDeDespesas, type ExtratoDeDespesas } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { montarDespesasEmMemoria } from '../_compartilhado/testes/despesasEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirExtratoDeDespesas } from './extratoDeDespesas.ts';

const CLIENTE = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const CORPO = { clienteId: CLIENTE, competencia: '2027-01-15' };
const VAZIO: ExtratoDeDespesas = { itens: [], documento: null };
const COM_ITENS: ExtratoDeDespesas = {
  itens: [
    {
      data: '2027-01-09',
      visita: 'Fazenda Boa Vista',
      categoria: 'pedagio',
      valor: 12,
      fotoCaminho: 'despesa/0190f3a2-7c4e-7a10-9b1d-0000000000d1/0190f3a2-7c4e-7a10-9b1d-0000000000a1.jpg',
    },
  ],
  documento: {
    documentoId: '0190f3a2-7c4e-7a10-9b1d-0000000000f1',
    caminho: 'extrato/0190f3a2-7c4e-7a10-9b1d-0000000000b1/2027-01-0190f3a2-7c4e-7a10-9b1d-0000000000f1.pdf',
    urlAssinada: 'https://exemplo.local/storage/v1/object/sign/despesa-documentos/extrato.pdf',
  },
};
const esquema = esquemaDeRespostaDaFuncao(esquemaDoExtratoDeDespesas);

function montar(resposta: Resultado<ExtratoDeDespesas, { codigo: string }> = sucesso(COM_ITENS)) {
  const cenario = montarDespesasEmMemoria({ lerExtrato: () => Promise.resolve(resposta) });
  return { ...cenario, funcao: definirExtratoDeDespesas(cenario.servidor) };
}

Deno.test('D-054 · extrato-de-despesas entrega as partes repassadas ao dono', async (t) => {
  await t.step('200 com data, visita, categoria, valor, foto e o PDF assinado', async () => {
    const { funcao, chamadas } = montar();
    const { status, corpo } = await chamarFuncao(funcao, CORPO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: COM_ITENS });
    assert.equal(esquema.safeParse(corpo).success, true);
    assert.deepEqual(chamadas.leituras, [
      {
        usuarioId: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70',
        clienteId: CLIENTE,
        competencia: '2027-01-15',
      },
    ]);
  });

  await t.step('mês sem parte repassada: lista vazia e nenhum documento', async () => {
    const { funcao } = montar(sucesso(VAZIO));
    const { status, corpo } = await chamarFuncao(funcao, CORPO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: VAZIO });
    assert.equal(esquema.safeParse(corpo).success, true);
  });

  await t.step('quem não vê R$ naquela fazenda: 403; fora do formato: 400; sem sessão: 401', async () => {
    const semPermissao = montar(falha({ codigo: 'sem_permissao_para_valores' }));
    assert.equal((await chamarFuncao(semPermissao.funcao, CORPO)).status, 403);
    const { funcao } = montar();
    assert.equal((await chamarFuncao(funcao, { ...CORPO, clienteId: 'boa-vista' })).status, 400);
    assert.equal((await chamarFuncao(funcao, CORPO, '')).status, 401);
  });
});

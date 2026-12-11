import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao } from '@central/contratos';
import { montarConsultorEmMemoria } from '../_compartilhado/testes/consultorEmMemoria.ts';
import { esquemaDaRespostaDaGestao } from '../_compartilhado/gestao.ts';
import { chamarFuncao, CONSULTOR_DA_FAZENDA, type PerfilDeTeste } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarDespesa } from './registrarDespesa.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000e1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e0a1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e0a2';
const CLIENTE_A = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const CLIENTE_B = '0190f3a2-7c4e-7a10-9b1d-0000000000b2';
const esquema = esquemaDeRespostaDaFuncao(esquemaDaRespostaDaGestao);
const DONO: PerfilDeTeste = { equipeMaxima: [], vinculos: [] };

const DESPESA = {
  id: ID,
  dia: '2027-01-09',
  categoria: 'pedagio',
  km: null,
  valor: 18.4,
  detalhe: 'Praça BR-158',
  fotoRef: null,
  visitaId: null,
  semComprovante: true,
  motivoSemComprovante: 'O recibo ficou na fazenda',
};

function pedido(despesa: object = DESPESA, chave = CHAVE) {
  return { chave, id: ID, comando: { tipo: 'lancar', despesa } };
}

function montar(perfil: PerfilDeTeste = CONSULTOR_DA_FAZENDA) {
  const cenario = montarConsultorEmMemoria(perfil);
  return { ...cenario, funcao: definirRegistrarDespesa(cenario.servidor) };
}

Deno.test('T-108 · registrar-despesa grava a despesa da própria pessoa', async (t) => {
  await t.step('consultor lança: 200 com a versão 1', async () => {
    const { status, corpo } = await chamarFuncao(montar().funcao, pedido());
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 1 } });
    assert.equal(esquema.safeParse(corpo).success, true);
  });

  await t.step('D-976 · sem comprovante exige motivo: 422', async () => {
    const semMotivo = { ...DESPESA, motivoSemComprovante: null };
    const { status, corpo } = await chamarFuncao(montar().funcao, pedido(semMotivo));
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'motivo_sem_comprovante_obrigatorio' }] });
  });

  await t.step('D-979 · o rateio e o repasse chegam ao registro gravado', async () => {
    const { funcao, repositorios } = montar();
    const partes = [
      { id: null, clienteId: CLIENTE_A, valor: 60, repassar: true },
      { id: null, clienteId: CLIENTE_B, valor: 40, repassar: false },
    ];
    const comRateio = { ...DESPESA, valor: 100, repassar: false, partes };
    assert.equal((await chamarFuncao(funcao, pedido(comRateio, OUTRA_CHAVE))).status, 200);
    const gravada = await repositorios.despesas.ler(ID);
    assert.equal(gravada.ok && gravada.valor?.repassar, false);
    assert.deepEqual(gravada.ok ? gravada.valor?.partes : null, partes);
  });

  await t.step('quem não é da Máxima: 403', async () => {
    const { status } = await chamarFuncao(montar(DONO).funcao, pedido());
    assert.equal(status, 403);
  });

  await t.step('km sem quilômetros é recusado pela regra: 422', async () => {
    const { status, corpo } = await chamarFuncao(montar().funcao, pedido({ ...DESPESA, categoria: 'km' }));
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'km_obrigatorio' }] });
  });

  await t.step('sem sessão: 401; entrada fora do formato: 400', async () => {
    assert.equal((await chamarFuncao(montar().funcao, pedido(), '')).status, 401);
    assert.equal((await chamarFuncao(montar().funcao, pedido({ ...DESPESA, valor: -1 }))).status, 400);
  });

  await t.step('ENG-090 · repetir a chave devolve o mesmo e anular avança a versão', async () => {
    const { funcao } = montar();
    const primeira = await chamarFuncao(funcao, pedido());
    assert.deepEqual((await chamarFuncao(funcao, pedido())).corpo, primeira.corpo);
    const anular = { chave: OUTRA_CHAVE, id: ID, comando: { tipo: 'anular', motivo: 'Lancei duas vezes' } };
    assert.deepEqual((await chamarFuncao(funcao, anular)).corpo, { ok: true, dados: { id: ID, versao: 2 } });
  });
});

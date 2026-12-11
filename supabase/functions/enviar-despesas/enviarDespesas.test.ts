import assert from 'node:assert/strict';
import {
  esquemaDaRespostaDoEnvioDasDespesas,
  esquemaDeRespostaDaFuncao,
  type RespostaDoEnvioDasDespesas,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { montarDespesasEmMemoria } from '../_compartilhado/testes/despesasEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirEnviarDespesas } from './enviarDespesas.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e0a1';
const CORPO = { chave: CHAVE, mes: '2027-01-15' };
const esquema = esquemaDeRespostaDaFuncao(esquemaDaRespostaDoEnvioDasDespesas);

function montar(resposta: Resultado<RespostaDoEnvioDasDespesas, { codigo: string }> = sucesso({ mes: '2027-01-01' })) {
  const cenario = montarDespesasEmMemoria({ enviarMes: () => Promise.resolve(resposta) });
  return { ...cenario, funcao: definirEnviarDespesas(cenario.servidor) };
}

Deno.test('E3 · enviar-despesas fecha o mês do próprio consultor', async (t) => {
  await t.step('200 com o mês normalizado e a chave repassada', async () => {
    const { funcao, chamadas } = montar();
    const { status, corpo } = await chamarFuncao(funcao, CORPO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { mes: '2027-01-01' } });
    assert.equal(esquema.safeParse(corpo).success, true);
    assert.deepEqual(chamadas.envios, [{ usuarioId: USUARIO_DE_TESTE.id, chave: CHAVE, competencia: '2027-01-15' }]);
  });

  await t.step('mês sem despesa lançada: 422; fora da Máxima: 403', async () => {
    const vazio = montar(falha({ codigo: 'nada_para_enviar' }));
    assert.equal((await chamarFuncao(vazio.funcao, CORPO)).status, 422);
    const semPerfil = montar(falha({ codigo: 'acao_fora_do_perfil' }));
    assert.equal((await chamarFuncao(semPerfil.funcao, CORPO)).status, 403);
  });

  await t.step('sem sessão: 401; entrada fora do formato: 400', async () => {
    const { funcao } = montar();
    assert.equal((await chamarFuncao(funcao, CORPO, '')).status, 401);
    assert.equal((await chamarFuncao(funcao, { ...CORPO, mes: 'janeiro' })).status, 400);
  });
});

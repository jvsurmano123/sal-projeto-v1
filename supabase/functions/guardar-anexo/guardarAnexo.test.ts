import assert from 'node:assert/strict';
import {
  esquemaDeRespostaDaFuncao,
  esquemaDoAnexoGuardado,
  TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64,
  type AnexoGuardadoNaResposta,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { paraBase64 } from '../_compartilhado/bytes.ts';
import { ANEXO_GUARDADO, montarDespesasEmMemoria } from '../_compartilhado/testes/despesasEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGuardarAnexo } from './guardarAnexo.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const DESPESA = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const CORPO = { id: ID, donoTipo: 'despesa', donoId: DESPESA, jpegBase64: paraBase64(JPEG) };
const esquema = esquemaDeRespostaDaFuncao(esquemaDoAnexoGuardado);

function montar(resposta: Resultado<AnexoGuardadoNaResposta, { codigo: string }> = sucesso(ANEXO_GUARDADO)) {
  const cenario = montarDespesasEmMemoria({ guardarAnexo: () => Promise.resolve(resposta) });
  return { ...cenario, funcao: definirGuardarAnexo(cenario.servidor) };
}

Deno.test('D-976 · guardar-anexo recebe o JPEG em base64 do próprio dono', async (t) => {
  await t.step('decodifica o base64 e responde o caminho guardado', async () => {
    const { funcao, chamadas } = montar();
    const { status, corpo } = await chamarFuncao(funcao, CORPO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: ANEXO_GUARDADO });
    assert.equal(esquema.safeParse(corpo).success, true);
    assert.deepEqual(chamadas.anexos, [
      { usuarioId: USUARIO_DE_TESTE.id, anexoId: ID, donoTipo: 'despesa', donoId: DESPESA, jpeg: JPEG },
    ]);
  });

  await t.step('ENG-090 · o mesmo anexo volta como ja_guardada', async () => {
    const { funcao } = montar(sucesso({ ...ANEXO_GUARDADO, repeticao: 'ja_guardada' }));
    const { status, corpo } = await chamarFuncao(funcao, CORPO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { ...ANEXO_GUARDADO, repeticao: 'ja_guardada' } });
  });

  await t.step('base64 acima do limite e corpo fora do formato: 400', async () => {
    const { funcao } = montar();
    const grande = 'A'.repeat(TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64 + 4);
    assert.equal((await chamarFuncao(funcao, { ...CORPO, jpegBase64: grande })).status, 400);
    assert.equal((await chamarFuncao(funcao, { ...CORPO, donoTipo: 'pasto' })).status, 400);
  });

  await t.step('dono de outra pessoa: 403; JPEG inválido: 422; sem sessão: 401', async () => {
    const deOutra = montar(falha({ codigo: 'anexo_de_outra_pessoa' }));
    assert.equal((await chamarFuncao(deOutra.funcao, CORPO)).status, 403);
    const invalido = montar(falha({ codigo: 'anexo_invalido' }));
    assert.equal((await chamarFuncao(invalido.funcao, CORPO)).status, 422);
    assert.equal((await chamarFuncao(invalido.funcao, CORPO, '')).status, 401);
  });
});

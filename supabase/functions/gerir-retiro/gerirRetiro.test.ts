import assert from 'node:assert/strict';
import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import type { ServidorDosRetiros } from '../_compartilhado/adaptadores/retirosDoServidor.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerirRetiro } from './gerirRetiro.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-00000000e201';
const RETIRO = '0190f3a2-7c4e-7a10-9b1d-00000000e202';
const ADMIN: UsuarioParaAutorizar = {
  id: '0190f3a2-7c4e-7a10-9b1d-00000000e203',
  equipeMaxima: ['consultor'],
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
};

function servidorQue(): ServidorDosRetiros {
  return { executar: (pedido) => Promise.resolve(sucesso({ id: pedido.id, versao: 1 })) };
}

Deno.test('T-280 · gerir-retiro', async (t) => {
  await t.step('o admin cria e inativa retiro', async () => {
    for (const tipo of ['criar', 'inativar'] as const) {
      const funcao = definirGerirRetiro(servidorQue(), () => Promise.resolve(ADMIN));
      const corpo =
        tipo === 'criar'
          ? { chave: RETIRO, id: RETIRO, comando: { tipo, fazendaId: FAZENDA, nome: 'Sede' } }
          : { chave: RETIRO, id: RETIRO, comando: { tipo, fazendaId: FAZENDA } };
      const { status, corpo: resposta } = await chamarFuncao(funcao, corpo);
      assert.equal(status, 200);
      assert.deepEqual(resposta, { ok: true, dados: { id: RETIRO, versao: 1 } });
    }
  });

  await t.step('quem não é da fazenda recebe 403', async () => {
    const funcao = definirGerirRetiro(servidorQue(), () => Promise.resolve({ ...ADMIN, vinculos: [] }));
    const { status } = await chamarFuncao(funcao, {
      chave: RETIRO,
      id: RETIRO,
      comando: { tipo: 'criar', fazendaId: FAZENDA, nome: 'Sede' },
    });
    assert.equal(status, 403);
  });
});

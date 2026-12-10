import assert from 'node:assert/strict';
import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import type { ServidorDosRetiros } from '../_compartilhado/retiros.ts';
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
  await t.step('o consultor cria, renomeia e inativa retiro', async () => {
    const comandos = [
      { tipo: 'criar', fazendaId: FAZENDA, nome: 'Sede' },
      { tipo: 'editar', fazendaId: FAZENDA, nome: 'Sede Nova' },
      { tipo: 'inativar', fazendaId: FAZENDA },
    ] as const;
    for (const comando of comandos) {
      const funcao = definirGerirRetiro(servidorQue(), () => Promise.resolve(ADMIN));
      const { status, corpo } = await chamarFuncao(funcao, { chave: RETIRO, id: RETIRO, comando });
      assert.equal(status, 200);
      assert.deepEqual(corpo, { ok: true, dados: { id: RETIRO, versao: 1 } });
    }
  });

  await t.step('nome vazio é recusado na entrada', async () => {
    const funcao = definirGerirRetiro(servidorQue(), () => Promise.resolve(ADMIN));
    const { status } = await chamarFuncao(funcao, {
      chave: RETIRO,
      id: RETIRO,
      comando: { tipo: 'editar', fazendaId: FAZENDA, nome: '   ' },
    });
    assert.equal(status, 400);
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

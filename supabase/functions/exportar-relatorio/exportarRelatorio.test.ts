import assert from 'node:assert/strict';
import type { PedidoDeRelatorio } from '@central/contratos';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO, usuarioDoCampo } from '@central/dominio/testes';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import type { ServidorDosRelatorios } from '../_compartilhado/relatoriosDoHistorico.ts';
import { definirExportarRelatorio } from './exportarRelatorio.ts';

const PEDIDO: PedidoDeRelatorio = {
  fazendaId: IDS_DO_CAMPO.fazenda,
  saida: 'auditoria',
  inicio: '2026-11-01',
  fim: '2026-11-30',
};

function servidor(usuario: UsuarioParaAutorizar, linhas = 3): ServidorDosRelatorios {
  return {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ ...usuario, id: usuarioId }),
    gerarRelatorio: (_pedido, token) => {
      assert.equal(typeof token, 'string');
      return Promise.resolve({ ok: true, valor: { pdf: new TextEncoder().encode('PDF de teste'), linhas } });
    },
  };
}

Deno.test('E16 · relatório do histórico em PDF', async (t) => {
  await t.step('quem vê a fazenda recebe o PDF em base64, com o nome pela saída e o período', async () => {
    const funcao = definirExportarRelatorio(servidor(usuarioDoCampo('admin')));
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        nome: 'historico-auditoria-2026-11-01-a-2026-11-30.pdf',
        pdfEmBase64: btoa('PDF de teste'),
        linhas: 3,
      },
    });
  });

  await t.step('quem não tem vínculo com a fazenda recebe 403 e nada é gerado', async () => {
    const funcao = definirExportarRelatorio(servidor({ id: IDS_DO_CAMPO.usuario, vinculos: [], equipeMaxima: [] }));
    const { status } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 403);
  });

  await t.step('entrada inválida (saída desconhecida) é 400', async () => {
    const funcao = definirExportarRelatorio(servidor(usuarioDoCampo('admin')));
    const { status } = await chamarFuncao(funcao, { ...PEDIDO, saida: 'inventada' });
    assert.equal(status, 400);
  });

  await t.step('sem sessão é 401', async () => {
    const funcao = definirExportarRelatorio(servidor(usuarioDoCampo('admin')));
    const { status } = await chamarFuncao(funcao, PEDIDO, '');
    assert.equal(status, 401);
  });

  await t.step('os desvios usam a mesma função, mudando só a saída', async () => {
    const funcao = definirExportarRelatorio(servidor(usuarioDoCampo('admin'), 1));
    const { status, corpo } = await chamarFuncao(funcao, { ...PEDIDO, saida: 'desvios' });
    assert.equal(status, 200);
    assert.equal(JSON.stringify(corpo).includes('historico-desvios-'), true);
  });
});

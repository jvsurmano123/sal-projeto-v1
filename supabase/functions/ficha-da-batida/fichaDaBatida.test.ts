import assert from 'node:assert/strict';
import type { FichaDaBatida } from '@central/contratos';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO, usuarioDoCampo } from '@central/dominio/testes';
import type { ServidorDasFichas } from '../_compartilhado/fichasDoCampo.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirFichaDaBatida } from './fichaDaBatida.ts';

const FICHA: FichaDaBatida = {
  fazendaId: IDS_DO_CAMPO.fazenda,
  nomeDaFazenda: 'Fazenda de Teste',
  dia: '2026-12-03',
  suplemento: 'Proteinado Seca 40',
  formula: 'v4',
  sacos: 2,
  ingredientes: [
    { nome: 'Milho moído', quilos: 40 },
    { nome: 'Núcleo mineral', quilos: 10 },
  ],
  observacao: null,
  responsavel: 'Seu Antônio',
};

function servidor(usuario: UsuarioParaAutorizar): ServidorDasFichas {
  return {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ ...usuario, id: usuarioId }),
    gerarFicha: () => Promise.resolve(new TextEncoder().encode('PDF de teste')),
  };
}

Deno.test('T-520 · ficha da batida em PDF', async (t) => {
  await t.step('quem vê a fazenda recebe o PDF em base64', async () => {
    const funcao = definirFichaDaBatida(servidor(usuarioDoCampo('suplementador')));
    const { status, corpo } = await chamarFuncao(funcao, FICHA);
    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { nome: 'ficha-da-batida-2026-12-03.pdf', pdfEmBase64: btoa('PDF de teste') },
    });
  });

  await t.step('quem não tem vínculo com a fazenda recebe 403', async () => {
    const funcao = definirFichaDaBatida(servidor({ id: IDS_DO_CAMPO.usuario, vinculos: [], equipeMaxima: [] }));
    const { status } = await chamarFuncao(funcao, FICHA);
    assert.equal(status, 403);
  });
});

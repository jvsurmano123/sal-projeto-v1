import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDosEventosRegistrados } from '@central/contratos';
import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste } from '@central/dominio/testes';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { chamarFuncao, FAZENDA_DE_OUTRA_CARTEIRA } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDosEventosRegistrados);

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: IDS_DO_CAMPO.cochoBuriti,
    loteId: IDS_DO_CAMPO.loteGarrotes,
    suplementoId: IDS_DO_CAMPO.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const DISTRIBUICAO_RETROATIVA: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: IDS_DO_CAMPO.cochoBuriti,
    loteId: IDS_DO_CAMPO.loteGarrotes,
    suplementoId: IDS_DO_CAMPO.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'retroativo',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

function remessa(...eventos: ReadonlyArray<unknown>) {
  return { fazendaId: IDS_DO_CAMPO.fazenda, aparelhoId: 'celular-a', eventos };
}

async function enviar(funcao: ReturnType<typeof definirRegistrarEventos>, corpo: unknown) {
  const { status, corpo: resposta } = await chamarFuncao(funcao, corpo);
  const lida = esquemaDaResposta.parse(resposta);
  assert.equal(status, 200);
  assert.ok(lida.ok);
  return lida.dados.resultados.map(({ situacao, repeticao, erro }) => [situacao, repeticao, erro?.codigo ?? null]);
}

Deno.test('D-206 · D-209 · D-713 · registrar-eventos', async (t) => {
  await t.step('reenviar a mesma remessa grava uma vez só', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz');
    const funcao = definirRegistrarEventos(servidor);
    const corpo = remessa(lancamentoDeTeste(DISTRIBUICAO));
    assert.deepEqual(await enviar(funcao, corpo), [['aceito', 'primeira_vez', null]]);
    assert.deepEqual(await enviar(funcao, corpo), [['aceito', 'ja_gravado', null]]);
    assert.equal(lancamentos.gravados().length, 1);
  });

  await t.step('um lançamento ruim não segura os outros da remessa', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('capataz');
    const bom = lancamentoDeTeste(DISTRIBUICAO);
    const deOutraFazenda = lancamentoDeTeste(DISTRIBUICAO, { fazendaId: FAZENDA_DE_OUTRA_CARTEIRA });
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa({ id: 'x' }, deOutraFazenda, bom));
    assert.deepEqual(resultados, [
      ['recusado', 'primeira_vez', 'lancamento_invalido'],
      ['recusado', 'primeira_vez', 'lancamento_de_outra_fazenda'],
      ['aceito', 'primeira_vez', null],
    ]);
  });

  await t.step('D-058 · o servidor confere o perfil de novo', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('vaqueiro');
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa(lancamentoDeTeste(DISTRIBUICAO)));
    assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'acao_fora_do_perfil']]);
    assert.equal(lancamentos.gravados().length, 0);
  });

  await t.step(
    'D-716 · com a distribuição desligada para o capataz, o servidor recusa com o motivo da exceção',
    async () => {
      const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz', [
        { permissao: 'lancar_cocho', estado: 'desliga' },
      ]);
      const resultados = await enviar(definirRegistrarEventos(servidor), remessa(lancamentoDeTeste(DISTRIBUICAO)));
      assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'acao_desligada_para_o_usuario']]);
      assert.equal(lancamentos.gravados().length, 0);
    },
  );

  await t.step('D-716 · sem a exceção, a mesma distribuição do capataz é aceita', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz');
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa(lancamentoDeTeste(DISTRIBUICAO)));
    assert.deepEqual(resultados, [['aceito', 'primeira_vez', null]]);
    assert.equal(lancamentos.gravados().length, 1);
  });

  await t.step('D-716 · ligar a distribuição para o vaqueiro libera o lançamento no servidor', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('vaqueiro', [{ permissao: 'lancar_cocho', estado: 'liga' }]);
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa(lancamentoDeTeste(DISTRIBUICAO)));
    assert.deepEqual(resultados, [['aceito', 'primeira_vez', null]]);
  });

  await t.step('D-053 · admin com a distribuição desligada tem o retroativo recusado', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('admin', [
      { permissao: 'lancar_cocho', estado: 'desliga' },
    ]);
    const resultados = await enviar(
      definirRegistrarEventos(servidor),
      remessa(lancamentoDeTeste(DISTRIBUICAO_RETROATIVA, { diaFato: '2026-12-01' })),
    );
    assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'acao_desligada_para_o_usuario']]);
    assert.equal(lancamentos.gravados().length, 0);
  });

  await t.step('D-053 · ligar a distribuição para o capataz não concede o retroativo', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('capataz', [{ permissao: 'lancar_cocho', estado: 'liga' }]);
    const resultados = await enviar(
      definirRegistrarEventos(servidor),
      remessa(lancamentoDeTeste(DISTRIBUICAO_RETROATIVA, { diaFato: '2026-12-01' })),
    );
    assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'acao_fora_do_perfil']]);
  });

  await t.step('defeito ao gravar fica para tentar de novo', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('capataz');
    const comDefeito = { ...servidor, registrarLancamento: () => Promise.reject(new Error('banco fora')) };
    const resultados = await enviar(definirRegistrarEventos(comDefeito), remessa(lancamentoDeTeste(DISTRIBUICAO)));
    assert.deepEqual(resultados, [['nao_processado', 'primeira_vez', 'falha_no_servidor']]);
  });

  await t.step('ENG-103 · remessa sem eventos ou sem sessão é recusada', async () => {
    const funcao = definirRegistrarEventos(montarServidorDoCampoEmMemoria('capataz').servidor);
    assert.equal((await chamarFuncao(funcao, remessa())).status, 400);
    assert.equal((await chamarFuncao(funcao, remessa(lancamentoDeTeste(DISTRIBUICAO)), '')).status, 401);
  });
});

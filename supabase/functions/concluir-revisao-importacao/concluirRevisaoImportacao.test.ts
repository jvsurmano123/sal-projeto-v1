import assert from 'node:assert/strict';
import { esquemaDaRevisaoDaImportacaoConcluida, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GERENTE_DA_FAZENDA,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { montarServidorDaRevisaoEmMemoria } from '../_compartilhado/testes/revisaoDaImportacaoEmMemoria.ts';
import { definirConcluirRevisaoImportacao } from './concluirRevisaoImportacao.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaRevisaoDaImportacaoConcluida);

Deno.test('D-830 · T-285 · concluir-revisao-importacao registra a conclusão da revisão', async (t) => {
  await t.step('consultor da carteira com tudo revisado: 200 com quem concluiu e quando', async () => {
    const { servidor, revisarTudo } = montarServidorDaRevisaoEmMemoria(CONSULTOR_DA_FAZENDA);
    await revisarTudo();

    const { status, corpo } = await chamarFuncao(definirConcluirRevisaoImportacao(servidor), {
      fazendaId: FAZENDA_DA_CARTEIRA,
    });

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        fazendaId: FAZENDA_DA_CARTEIRA,
        revisorId: USUARIO_DE_TESTE.id,
        concluidaEm: '2027-01-10T16:00:00.000Z',
      },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
  });

  await t.step('D-830 · com pendências: 422 revisao_com_pendencias', async () => {
    const { servidor } = montarServidorDaRevisaoEmMemoria(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(definirConcluirRevisaoImportacao(servidor), {
      fazendaId: FAZENDA_DA_CARTEIRA,
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'revisao_com_pendencias' }] });
  });

  await t.step('D-714 · gerente da fazenda não conclui: 403 acao_fora_do_perfil', async () => {
    const { servidor, memoria } = montarServidorDaRevisaoEmMemoria(GERENTE_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(definirConcluirRevisaoImportacao(servidor), {
      fazendaId: FAZENDA_DA_CARTEIRA,
    });

    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
    const lido = await memoria.revisao.lerRevisaoDaImportacao(FAZENDA_DA_CARTEIRA);
    assert.equal(lido.ok && lido.valor?.conclusao, undefined);
  });

  await t.step('D-714 · consultor sem vínculo com a fazenda: 403 sem_vinculo_com_a_fazenda', async () => {
    const { servidor } = montarServidorDaRevisaoEmMemoria(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(definirConcluirRevisaoImportacao(servidor), {
      fazendaId: FAZENDA_DE_OUTRA_CARTEIRA,
    });

    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
  });

  await t.step('fazendaId que não é uuid: 400 antes de chegar ao caso de uso', async () => {
    const { servidor } = montarServidorDaRevisaoEmMemoria(CONSULTOR_DA_FAZENDA);

    const { status } = await chamarFuncao(definirConcluirRevisaoImportacao(servidor), { fazendaId: 'fazenda' });

    assert.equal(status, 400);
  });
});

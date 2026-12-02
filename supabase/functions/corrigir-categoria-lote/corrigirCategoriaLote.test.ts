import assert from 'node:assert/strict';
import { esquemaDaCategoriaCorrigida, esquemaDeRespostaDaFuncao } from '@central/contratos';
import {
  CHAVE,
  CONSULTOR_SEM_VINCULO,
  LOTE_DE_GARROTES,
  LOTE_IMPORTADO,
  montarServidorDoCadastroEmMemoria,
  OUTRA_CHAVE,
} from '../_compartilhado/testes/cadastroEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GESTOR,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirCorrigirCategoriaLote } from './corrigirCategoriaLote.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaCategoriaCorrigida);

const CORRECAO_PARA_GARROTE = {
  chave: CHAVE,
  fazendaId: FAZENDA_DA_CARTEIRA,
  loteId: LOTE_IMPORTADO,
  categoria: 'garrote',
};

function corrigirComo(perfil: PerfilDeTeste) {
  const cenario = montarServidorDoCadastroEmMemoria(perfil);
  return { ...cenario, funcao: definirCorrigirCategoriaLote(cenario.servidor) };
}

Deno.test(
  'D-830 · D-216 · ENG-103 · issue 342 · corrigir-categoria-lote fecha a revisão do lote importado',
  async (t) => {
    await t.step(
      'consultor com vínculo corrige: 200 com a categoria, o revisor e o instante, e a revisão fecha',
      async () => {
        const { funcao, cadastro } = corrigirComo(CONSULTOR_DA_FAZENDA);

        const { status, corpo } = await chamarFuncao(funcao, CORRECAO_PARA_GARROTE);

        assert.equal(status, 200);
        assert.deepEqual(corpo, {
          ok: true,
          dados: {
            fazendaId: FAZENDA_DA_CARTEIRA,
            loteId: LOTE_IMPORTADO,
            categoria: 'garrote',
            revisorId: USUARIO_DE_TESTE.id,
            revisadaEm: '2027-01-10T16:00:00.000Z',
          },
        });
        assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
        assert.deepEqual(cadastro.lote(LOTE_IMPORTADO), {
          id: LOTE_IMPORTADO,
          categoria: 'garrote',
          revisaoDaImportacao: 'fechada',
        });
      },
    );

    for (const [nome, perfil, fazendaId] of [
      ['gestor sem vínculo', GESTOR, FAZENDA_DA_CARTEIRA],
      ['consultor sem vínculo', CONSULTOR_SEM_VINCULO, FAZENDA_DA_CARTEIRA],
      ['consultor em fazenda de outra carteira', CONSULTOR_DA_FAZENDA, FAZENDA_DE_OUTRA_CARTEIRA],
    ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
      await t.step(`D-714 · ${nome} não corrige a categoria: 403 e a revisão continua pendente`, async () => {
        const { funcao, cadastro } = corrigirComo(perfil);

        const { status, corpo } = await chamarFuncao(funcao, { ...CORRECAO_PARA_GARROTE, fazendaId });

        assert.equal(status, 403);
        assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
        assert.equal(cadastro.lote(LOTE_IMPORTADO)?.revisaoDaImportacao, 'pendente');
      });
    }

    await t.step('D-906 · a_revisar ou categoria fora da lista: 400 no campo categoria', async () => {
      const { funcao } = corrigirComo(CONSULTOR_DA_FAZENDA);

      const { status, corpo } = await chamarFuncao(funcao, { ...CORRECAO_PARA_GARROTE, categoria: 'a_revisar' });

      assert.equal(status, 400);
      assert.deepEqual(corpo, {
        ok: false,
        erros: [{ codigo: 'campo_invalido', campo: 'categoria', detalhe: 'invalid_value' }],
      });
    });

    await t.step(
      'D-830 · lote que não veio da importação com a_revisar: 422 lote_sem_categoria_a_revisar',
      async () => {
        const { funcao } = corrigirComo(CONSULTOR_DA_FAZENDA);

        const { status, corpo } = await chamarFuncao(funcao, { ...CORRECAO_PARA_GARROTE, loteId: LOTE_DE_GARROTES });

        assert.equal(status, 422);
        assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'lote_sem_categoria_a_revisar' }] });
      },
    );

    await t.step('ENG-090 · repetir com a mesma chave devolve a mesma resposta e grava uma vez só', async () => {
      const { funcao } = corrigirComo(CONSULTOR_DA_FAZENDA);

      const primeira = await chamarFuncao(funcao, CORRECAO_PARA_GARROTE);
      const segunda = await chamarFuncao(funcao, CORRECAO_PARA_GARROTE);

      assert.equal(segunda.status, 200);
      assert.deepEqual(segunda.corpo, primeira.corpo);
    });

    await t.step(
      'ENG-090 · outra chave no lote já corrigido não regrava: 422 lote_sem_categoria_a_revisar',
      async () => {
        const { funcao, cadastro } = corrigirComo(CONSULTOR_DA_FAZENDA);

        await chamarFuncao(funcao, CORRECAO_PARA_GARROTE);
        const outra = await chamarFuncao(funcao, {
          ...CORRECAO_PARA_GARROTE,
          chave: OUTRA_CHAVE,
          categoria: 'novilha',
        });

        assert.equal(outra.status, 422);
        assert.deepEqual(outra.corpo, { ok: false, erros: [{ codigo: 'lote_sem_categoria_a_revisar' }] });
        assert.equal(cadastro.lote(LOTE_IMPORTADO)?.categoria, 'garrote');
      },
    );

    await t.step(
      'ENG-090 · D-924 · a mesma chave com outra categoria: 409 chave_reutilizada e a categoria fica',
      async () => {
        const { funcao, cadastro } = corrigirComo(CONSULTOR_DA_FAZENDA);

        await chamarFuncao(funcao, CORRECAO_PARA_GARROTE);
        const { status, corpo } = await chamarFuncao(funcao, { ...CORRECAO_PARA_GARROTE, categoria: 'novilha' });

        assert.equal(status, 409);
        assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'chave_reutilizada' }] });
        assert.equal(cadastro.lote(LOTE_IMPORTADO)?.categoria, 'garrote');
      },
    );

    await t.step('sem sessão: 401 e a revisão continua pendente', async () => {
      const { funcao, cadastro } = corrigirComo(CONSULTOR_DA_FAZENDA);

      const { status } = await chamarFuncao(funcao, CORRECAO_PARA_GARROTE, '');

      assert.equal(status, 401);
      assert.equal(cadastro.lote(LOTE_IMPORTADO)?.revisaoDaImportacao, 'pendente');
    });
  },
);

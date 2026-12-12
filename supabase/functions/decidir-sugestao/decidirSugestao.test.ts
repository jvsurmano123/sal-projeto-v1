import assert from 'node:assert/strict';
import type { SugestaoParaDecidir } from '@central/aplicacao';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { montarSugestoesEmMemoria } from '../_compartilhado/testes/sugestoesEmMemoria.ts';
import { definirDecidirSugestao } from './decidirSugestao.ts';

const SUGESTAO = '0190f3a2-7c4e-7a10-9b1d-00000000e101';
const FAZENDA = I.fazenda;

const ORIGINAL = lancamentoDeTeste({
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 6,
    instrucaoSacos: 2,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
});

function sugestao(mudancas: Partial<SugestaoParaDecidir> = {}): SugestaoParaDecidir {
  return {
    id: SUGESTAO,
    fazendaId: FAZENDA,
    regra: 'fora_da_faixa',
    situacao: 'sugerida',
    sacosSugeridos: 9,
    sacosVigentes: null,
    lancamento: ORIGINAL,
    situacaoDoLancamento: 'aceito',
    ...mudancas,
  };
}

const CONSULTOR: Omit<UsuarioParaAutorizar, 'id'> = {
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: [],
};

function montar(usuario: Omit<UsuarioParaAutorizar, 'id'>, sugestoes = [sugestao()]) {
  const { memoria, servidor } = montarSugestoesEmMemoria(usuario, sugestoes);
  return { memoria, funcao: definirDecidirSugestao(servidor) };
}

const ACEITE = { fazendaId: FAZENDA, sugestaoId: SUGESTAO, decisao: 'aceita', motivo: null };

Deno.test('D-951 · D-1029 · decidir-sugestao pela fazenda', async (t) => {
  await t.step('só admin ou gerente aceita: consultor, dono e capataz recebem 403', async () => {
    const dono: Omit<UsuarioParaAutorizar, 'id'> = {
      vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }],
      equipeMaxima: [],
    };
    for (const usuario of [CONSULTOR, dono, usuarioDoCampo('capataz')]) {
      const { memoria, funcao } = montar(usuario);
      const { status, corpo } = await chamarFuncao(funcao, ACEITE);
      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sugestao_so_admin_ou_gerente' }] });
      assert.deepEqual(memoria.livro(), []);
    }
  });

  await t.step('aceitar cria a correção no livro, mantém o original e refaz o saldo', async () => {
    for (const usuario of [usuarioDoCampo('admin'), usuarioDoCampo('gerente')]) {
      const { memoria, funcao } = montar(usuario);
      const { status, corpo } = await chamarFuncao(funcao, ACEITE);
      assert.equal(status, 200);
      assert.deepEqual(corpo, { ok: true, dados: { id: SUGESTAO, versao: 2 } });
      assert.deepEqual(
        memoria.livro().map(({ tipo, sobre, sacos }) => ({ tipo, sobre, sacos })),
        [{ tipo: 'correcao', sobre: ORIGINAL.id, sacos: 9 }],
      );
      assert.equal(memoria.sugestao(SUGESTAO)?.lancamento?.payload, ORIGINAL.payload);
      assert.equal(memoria.pacoteAtual().suplementos[0]?.sacos, 9);
    }
  });

  await t.step('aceitar a distribuição repetida anula o original e devolve os sacos', async () => {
    const { memoria, funcao } = montar(usuarioDoCampo('gerente'), [
      sugestao({ regra: 'distribuicao_repetida', sacosSugeridos: null }),
    ]);
    assert.equal((await chamarFuncao(funcao, ACEITE)).status, 200);
    assert.equal(memoria.livro()[0]?.tipo, 'anulacao');
    assert.equal(memoria.pacoteAtual().suplementos[0]?.sacos, 18);
  });

  await t.step('duas correções no mesmo lançamento e anulação depois de correção mantêm o saldo certo', async () => {
    const OUTRA = '0190f3a2-7c4e-7a10-9b1d-00000000e102';
    const dupla = montar(usuarioDoCampo('gerente'), [sugestao(), sugestao({ id: OUTRA, regra: 'salto_no_historico' })]);
    assert.equal((await chamarFuncao(dupla.funcao, ACEITE)).status, 200);
    assert.equal((await chamarFuncao(dupla.funcao, { ...ACEITE, sugestaoId: OUTRA })).status, 409);
    assert.equal(dupla.memoria.pacoteAtual().suplementos[0]?.sacos, 9);
    assert.equal(dupla.memoria.livro().length, 1);
    const anulacao = montar(usuarioDoCampo('gerente'), [
      sugestao({ regra: 'distribuicao_repetida', sacosSugeridos: null, sacosVigentes: 4 }),
    ]);
    assert.equal((await chamarFuncao(anulacao.funcao, ACEITE)).status, 200);
    assert.equal(anulacao.memoria.pacoteAtual().suplementos[0]?.sacos, 16);
  });

  await t.step('recusar sem motivo é recusado; com motivo, grava a recusa', async () => {
    const { memoria, funcao } = montar(usuarioDoCampo('admin'));
    const semMotivo = await chamarFuncao(funcao, { ...ACEITE, decisao: 'recusada', motivo: ' ' });
    assert.equal(semMotivo.status, 422);
    assert.deepEqual(semMotivo.corpo, { ok: false, erros: [{ codigo: 'motivo_da_recusa_obrigatorio' }] });
    const comMotivo = await chamarFuncao(funcao, { ...ACEITE, decisao: 'recusada', motivo: 'o lote recebeu reforço' });
    assert.equal(comMotivo.status, 200);
    assert.equal(memoria.sugestao(SUGESTAO)?.situacao, 'recusada');
    assert.deepEqual(memoria.livro(), []);
  });

  await t.step('sugestão já decidida volta como conflito', async () => {
    const { funcao } = montar(usuarioDoCampo('admin'), [sugestao({ situacao: 'aceita' })]);
    const { status, corpo } = await chamarFuncao(funcao, ACEITE);
    assert.equal(status, 409);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sugestao_ja_decidida' }] });
  });
});

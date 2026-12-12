import assert from 'node:assert/strict';
import { montarConsultorEmMemoria } from '../_compartilhado/testes/consultorEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirImplantarFazenda } from './implantarFazenda.ts';

const RETIRO = '0190f3a2-7c4e-7a10-9b1d-0000000000d7';
const LOTE = '0190f3a2-7c4e-7a10-9b1d-0000000000d8';
const PASTO = '0190f3a2-7c4e-7a10-9b1d-0000000000d9';
const CATEGORIA = '0190f3a2-7c4e-7a10-9b1d-0000000000da';
const RACA = '0190f3a2-7c4e-7a10-9b1d-0000000000db';
const OUTRA_CATEGORIA = '0190f3a2-7c4e-7a10-9b1d-0000000000dc';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000d0a1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000d0a2';

function retiro(fazendaId: string = FAZENDA_DA_CARTEIRA) {
  return {
    chave: CHAVE,
    id: RETIRO,
    comando: { tipo: 'criar_retiro', retiro: { id: RETIRO, fazendaId, nome: 'Sede' } },
  };
}

function lote(cabecas = 120) {
  return {
    chave: OUTRA_CHAVE,
    id: LOTE,
    comando: {
      tipo: 'criar_lote',
      lote: {
        id: LOTE,
        fazendaId: FAZENDA_DA_CARTEIRA,
        nome: 'Garrotes 1',
        pastoId: PASTO,
        categoriaId: CATEGORIA,
        cabecas,
      },
    },
  };
}

function montar(perfil: PerfilDeTeste = CONSULTOR_DA_FAZENDA) {
  const cenario = montarConsultorEmMemoria(perfil);
  return { ...cenario, funcao: definirImplantarFazenda(cenario.servidor) };
}

Deno.test('T-121 · implantar-fazenda cria retiro e lote na fazenda do consultor', async (t) => {
  await t.step('consultor da fazenda cria retiro e lote: 200', async () => {
    const { funcao } = montar();
    assert.deepEqual((await chamarFuncao(funcao, retiro())).corpo, { ok: true, dados: { id: RETIRO, versao: 1 } });
    assert.deepEqual((await chamarFuncao(funcao, lote())).corpo, { ok: true, dados: { id: LOTE, versao: 1 } });
  });

  await t.step('D-066 · fazenda de outra carteira: 403', async () => {
    assert.equal((await chamarFuncao(montar().funcao, retiro(FAZENDA_DE_OUTRA_CARTEIRA))).status, 403);
  });

  await t.step('lote com cabeças fora do formato: 400', async () => {
    assert.equal((await chamarFuncao(montar().funcao, lote(0))).status, 400);
  });

  await t.step('D-312 · lote com composição, era estimada e raça: 200 e grava cada linha', async () => {
    const { funcao, repositorios } = montar();
    const composicao = [
      { categoriaId: CATEGORIA, cabecas: 80, era: '2025-03-01', eraEstimada: true, racaId: RACA },
      { categoriaId: OUTRA_CATEGORIA, cabecas: 40, era: null, eraEstimada: true, racaId: null },
    ];
    const pedido = lote();
    const corpo = { ...pedido, comando: { ...pedido.comando, lote: { ...pedido.comando.lote, composicao } } };
    assert.equal((await chamarFuncao(funcao, corpo)).status, 200);
    const lido = await repositorios.implantacao.ler(LOTE);
    assert.ok(lido.ok && lido.valor !== null && 'composicao' in lido.valor);
    assert.deepEqual(lido.valor.composicao, composicao);
  });

  await t.step('composição que não soma as cabeças do lote: 422', async () => {
    const composicao = [{ categoriaId: CATEGORIA, cabecas: 10, era: null, eraEstimada: true, racaId: null }];
    const pedido = lote();
    const corpo = { ...pedido, comando: { ...pedido.comando, lote: { ...pedido.comando.lote, composicao } } };
    assert.equal((await chamarFuncao(montar().funcao, corpo)).status, 422);
  });

  await t.step('ENG-090 · repetir a chave não recria', async () => {
    const { funcao } = montar();
    const primeira = await chamarFuncao(funcao, retiro());
    assert.deepEqual((await chamarFuncao(funcao, retiro())).corpo, primeira.corpo);
  });
});

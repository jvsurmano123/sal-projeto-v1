import assert from 'node:assert/strict';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { esquemaDeRespostaDaFuncao } from '@central/contratos';
import type { ConfiguracaoDaFazenda } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarConfiguracaoDaFazenda } from '../_compartilhado/configuracaoDaFazenda.ts';
import { esquemaDaRespostaDaGestao } from '../_compartilhado/gestao.ts';
import { criarRepositorioEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  AGORA,
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirSalvarConfiguracaoFazenda } from './salvarConfiguracaoFazenda.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000f2a1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000f2a2';
const esquema = esquemaDeRespostaDaFuncao(esquemaDaRespostaDaGestao);
const ADMIN_DA_FAZENDA: PerfilDeTeste = {
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'admin', retiros: [] }],
};

function pedido(pesoDoSacoKg: number | null = 30, chave = CHAVE, fazendaId = FAZENDA_DA_CARTEIRA) {
  return {
    chave,
    id: fazendaId,
    comando: { tipo: 'salvar', configuracao: { fazendaId, pesoDoSacoKg, capacidadeDoVeiculoKg: 6000 } },
  };
}

function montar(perfil: PerfilDeTeste = ADMIN_DA_FAZENDA) {
  const servidor = ligarConfiguracaoDaFazenda({
    configuracoes: criarRepositorioEmMemoria<ConfiguracaoDaFazenda>(),
    lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }),
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
  });
  return definirSalvarConfiguracaoFazenda(servidor);
}

Deno.test('T-284 · salvar-configuracao-fazenda grava peso do saco e capacidade do veículo', async (t) => {
  await t.step('admin da fazenda grava: 200 com a versão 1', async () => {
    const { status, corpo } = await chamarFuncao(montar(), pedido());
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: FAZENDA_DA_CARTEIRA, versao: 1 } });
    assert.equal(esquema.safeParse(corpo).success, true);
  });

  await t.step('consultor responsável grava; gerente não: 403', async () => {
    assert.equal((await chamarFuncao(montar(CONSULTOR_DA_FAZENDA), pedido())).status, 200);
    const { status, corpo } = await chamarFuncao(montar(GERENTE_DA_FAZENDA), pedido());
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  });

  await t.step('D-066 · fazenda de outra pessoa: 403', async () => {
    const { status } = await chamarFuncao(montar(), pedido(30, CHAVE, FAZENDA_DE_OUTRA_CARTEIRA));
    assert.equal(status, 403);
  });

  await t.step('sem sessão: 401; saco acima de 100 kg: 400', async () => {
    assert.equal((await chamarFuncao(montar(), pedido(), '')).status, 401);
    assert.equal((await chamarFuncao(montar(), pedido(150))).status, 400);
  });

  await t.step('ENG-090 · repetir a chave devolve o mesmo e salvar de novo avança a versão', async () => {
    const funcao = montar();
    const primeira = await chamarFuncao(funcao, pedido());
    assert.deepEqual((await chamarFuncao(funcao, pedido())).corpo, primeira.corpo);
    const { corpo } = await chamarFuncao(funcao, pedido(null, OUTRA_CHAVE));
    assert.deepEqual(corpo, { ok: true, dados: { id: FAZENDA_DA_CARTEIRA, versao: 2 } });
  });
});

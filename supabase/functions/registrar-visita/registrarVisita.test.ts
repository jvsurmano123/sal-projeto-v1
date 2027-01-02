import assert from 'node:assert/strict';
import {
  esquemaDasFontesDoRelatorio,
  esquemaDeRespostaDaFuncao,
  esquemaDosRoteirosPublicados,
} from '@central/contratos';
import { esquemaDaRespostaDaGestao } from '../_compartilhado/gestao.ts';
import { montarGestaoEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GERENTE_DA_FAZENDA,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import {
  fontesNoBanco,
  fotoNoBanco,
  fotoNumero,
  VISITA_DO_RELATORIO,
  VISITA_NO_BANCO,
} from '../_compartilhado/testes/relatorioMontadoDeTeste.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirRegistrarVisita } from './registrarVisita.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a2';
const esquema = esquemaDeRespostaDaFuncao(esquemaDaRespostaDaGestao);

function pedido(fazendaId: string = FAZENDA_DA_CARTEIRA) {
  return {
    chave: CHAVE,
    id: ID,
    comando: {
      tipo: 'agendar',
      visita: { id: ID, fazendaId, dia: '2027-01-12', hora: '07:30', objetivo: 'Mensal', roteiro: [] },
    },
  };
}

function montar(perfil = CONSULTOR_DA_FAZENDA) {
  const cenario = montarGestaoEmMemoria(perfil);
  return { ...cenario, funcao: definirRegistrarVisita(cenario.servidor) };
}

Deno.test('registrar-visita grava o que o domínio permite e recusa o resto', async (t) => {
  await t.step('quem pode grava: 200 com a versão 1', async () => {
    const { status, corpo } = await chamarFuncao(montar().funcao, pedido());
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 1 } });
    assert.equal(esquema.safeParse(corpo).success, true);
  });

  await t.step('fora do perfil: 403', async () => {
    const { status, corpo } = await chamarFuncao(montar(GERENTE_DA_FAZENDA).funcao, pedido());
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  });

  await t.step('D-066 · fazenda de outra pessoa: 403', async () => {
    const { status } = await chamarFuncao(montar().funcao, pedido(FAZENDA_DE_OUTRA_CARTEIRA));
    assert.equal(status, 403);
  });

  await t.step('sem sessão: 401; entrada fora do formato: 400', async () => {
    assert.equal((await chamarFuncao(montar().funcao, pedido(), '')).status, 401);
    assert.equal((await chamarFuncao(montar().funcao, { ...pedido(), id: 'x' })).status, 400);
  });

  await t.step('ENG-090 · repetir a chave devolve o mesmo e a chave com outro conteúdo dá 409', async () => {
    const { funcao } = montar();
    const primeira = await chamarFuncao(funcao, pedido());
    assert.deepEqual((await chamarFuncao(funcao, pedido())).corpo, primeira.corpo);
    const trocada = { ...pedido(), comando: { tipo: 'fazer_checkin', kmInicial: 120 } };
    assert.equal((await chamarFuncao(funcao, trocada)).status, 409);
  });

  await t.step('o passo seguinte avança a versão', async () => {
    const { funcao } = montar();
    await chamarFuncao(funcao, pedido());
    const { corpo } = await chamarFuncao(funcao, {
      chave: OUTRA_CHAVE,
      id: ID,
      comando: { tipo: 'fazer_checkin', kmInicial: 120 },
    });
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 2 } });
  });
});

function montarComVisita(visita: object = {}) {
  const banco = fontesNoBanco({
    visita: { ...VISITA_NO_BANCO, consultor_id: USUARIO_DE_TESTE.id, ...visita },
    fotos: [fotoNoBanco(fotoNumero(1)), fotoNoBanco(fotoNumero(2), null, 'odometro_final')],
  });
  const { fontes } = esquemaDasFontesDoRelatorio.parse(banco);
  const roteiros = esquemaDosRoteirosPublicados.parse(banco.roteiros);
  const cenario = montarGestaoEmMemoria(CONSULTOR_DA_FAZENDA, [], {
    visitas: [fontes.visita],
    fotos: fontes.fotos,
    roteiros,
  });
  const enviar = (comando: object, chave = CHAVE) =>
    chamarFuncao(definirRegistrarVisita(cenario.servidor), { chave, id: VISITA_DO_RELATORIO, comando });
  return { ...cenario, enviar };
}

Deno.test('SAA-267 · registrar-visita confere a medida na versão fixada', async (t) => {
  const emAndamento = { situacao: 'em_andamento', checkout_em: null };
  const responder = (itemId: string) => ({
    tipo: 'responder_itens',
    respostas: [{ itemId, situacao: 'atencao', observacao: '', medidas: [{ pastoId: null, valor: 25 }] }],
  });

  await t.step('a pergunta que pede medida: 200', async () => {
    const { enviar, repositorios } = montarComVisita(emAndamento);
    assert.equal((await enviar(responder('espaco'))).status, 200);
    const lida = await repositorios.visitas.ler(VISITA_DO_RELATORIO);
    assert.ok(lida.ok);
    const item = lida.valor?.roteiro.find(({ doCelular }) => doCelular?.itemId === 'espaco');
    assert.deepEqual(item?.medidas, [{ pastoId: null, valor: 25 }]);
  });

  await t.step('a pergunta que não pede: 422 com o item, sem gravar', async () => {
    const { enviar, repositorios } = montarComVisita(emAndamento);
    const { status, corpo } = await enviar(responder('cocho-limpo'));
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'item_sem_medida', campo: 'cocho-limpo' }] });
    const lida = await repositorios.visitas.ler(VISITA_DO_RELATORIO);
    assert.ok(lida.ok && lida.valor?.versao === VISITA_NO_BANCO.versao);
  });
});

Deno.test('SAA-267 · registrar-visita guarda o resumo e a escolha de fotos', async (t) => {
  await t.step('o resumo novo não apaga a observação da visita', async () => {
    const { enviar, repositorios } = montarComVisita();
    const { status, corpo } = await enviar({ tipo: 'salvar_resumo', resumo: 'Para o cliente', lido: null });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: VISITA_DO_RELATORIO, versao: 1 } });
    const visita = await repositorios.visitas.ler(VISITA_DO_RELATORIO);
    assert.ok(visita.ok && visita.valor?.relatorio === VISITA_NO_BANCO.relatorio);
  });

  await t.step('outra tela escreveu no meio: 409 sem sobrescrever', async () => {
    const { enviar, repositorios } = montarComVisita();
    await enviar({ tipo: 'salvar_resumo', resumo: 'Primeiro', lido: null });
    const { status } = await enviar({ tipo: 'salvar_resumo', resumo: 'Segundo', lido: null }, OUTRA_CHAVE);
    assert.equal(status, 409);
    const guardado = await repositorios.relatorios.ler(VISITA_DO_RELATORIO);
    assert.ok(guardado.ok && guardado.valor?.resumo === 'Primeiro');
  });

  await t.step('a foto do painel não pode ser escolhida', async () => {
    const { enviar } = montarComVisita();
    const escolher = (fotoId: string) => ({ tipo: 'escolher_fotos', escolhas: [{ fotoId, vai: true }] });
    assert.equal((await enviar(escolher(fotoNumero(2)))).status, 422);
    assert.equal((await enviar(escolher(fotoNumero(1)))).status, 200);
  });

  await t.step('salvar_relatorio da aba antiga continua aceito', async () => {
    const { enviar } = montarComVisita();
    assert.equal((await enviar({ tipo: 'salvar_relatorio', relatorio: 'Texto da aba antiga' })).status, 200);
  });
});

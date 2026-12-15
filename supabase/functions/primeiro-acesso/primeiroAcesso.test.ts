import assert from 'node:assert/strict';
import { criarPrimeiroAcesso, type AparelhoDoPrimeiroAcesso, type DecisaoDoPrimeiroAcesso } from '@central/aplicacao';
import { paraInstante } from '@central/dominio';
import { criarDependenciasEmMemoria } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { criarManipuladorPublico } from '../_compartilhado/manipuladorPublico.ts';
import type { ServidorDePessoasSemEmail } from '../_compartilhado/composicao.ts';
import { definirPrimeiroAcesso } from './primeiroAcesso.ts';

type Pedido = Parameters<ServidorDePessoasSemEmail['primeiroAcesso']>[0];

function montar(decisao: DecisaoDoPrimeiroAcesso) {
  const recebidos: Pedido[] = [];
  const consumidos: string[] = [];
  const aparelhos: AparelhoDoPrimeiroAcesso[] = [];
  const avisos: string[] = [];
  const senhas: Array<{ readonly usuarioId: string; readonly senha: string }> = [];
  const primeiroAcesso = criarPrimeiroAcesso({
    decisor: { decidir: () => Promise.resolve({ ok: true, valor: decisao }) },
    pessoas: {
      consumirCodigo: (usuarioId: string, aparelho: AparelhoDoPrimeiroAcesso) => {
        consumidos.push(usuarioId);
        aparelhos.push(aparelho);
        return Promise.resolve({ ok: true, valor: null });
      },
      lerPessoa: () => Promise.resolve({ ok: true, valor: null }),
    },
    contas: {
      atualizarSenha: (usuarioId: string, senha: string) => {
        senhas.push({ usuarioId, senha });
        return Promise.resolve({ ok: true, valor: null });
      },
    },
    cofre: {
      sortearSenha: () => Promise.resolve('senha-provisoria'),
      sortearCodigo: () => '123456',
      resumirCodigo: (codigo: string) => Promise.resolve(`hash:${codigo}`),
      resumirRede: (rede: string) => Promise.resolve(`rede:${rede}`),
    },
    notificador: {
      avisarCincoErros: (aviso) => {
        avisos.push(aviso.usuarioId);
        return Promise.resolve({ ok: true, valor: null });
      },
    },
    relogio: { agora: () => paraInstante(Date.parse('2026-12-09T12:00:00.000Z')) },
  });
  const servidor = {
    resumirRede: (rede: string) => Promise.resolve(`rede:${rede}`),
    primeiroAcesso: async (pedido: Pedido) => {
      recebidos.push(pedido);
      return primeiroAcesso(pedido);
    },
  } satisfies Pick<ServidorDePessoasSemEmail, 'primeiroAcesso' | 'resumirRede'>;
  const manipular = criarManipuladorPublico(definirPrimeiroAcesso(servidor), criarDependenciasEmMemoria());
  const chamar = async (
    entrada: unknown,
    cabecalhos: Record<string, string> = { 'x-forwarded-for': '203.0.113.10' },
  ) => {
    const resposta = await manipular(
      new Request('http://local/primeiro-acesso', {
        method: 'POST',
        headers: cabecalhos,
        body: JSON.stringify(entrada),
      }),
    );
    const corpo: unknown = await resposta.json();
    return { status: resposta.status, corpo };
  };
  return { chamar, recebidos, consumidos, avisos, senhas, aparelhos };
}

const PEDIDO = { usuario: 'joao', codigo: '123456', novaSenha: 'senha-nova-forte' };

Deno.test('primeiro-acesso conclui sem sessão e envia a rede anonimizada', async () => {
  const { chamar, recebidos, consumidos } = montar({ situacao: 'ok', usuarioId: 'usuario-1' });
  const resposta = await chamar(PEDIDO);
  assert.equal(resposta.status, 200);
  assert.deepEqual(resposta.corpo, { ok: true, dados: { concluido: true } });
  assert.equal(recebidos[0]?.redeHash, 'rede:203.0.113.10');
  assert.deepEqual(consumidos, ['usuario-1']);
});

Deno.test('primeiro-acesso com o código certo grava a senha nova da pessoa certa e apaga o código', async () => {
  const { chamar, consumidos, senhas } = montar({ situacao: 'ok', usuarioId: 'usuario-7' });
  const resposta = await chamar({ ...PEDIDO, novaSenha: 'outra-senha-escolhida' });
  assert.equal(resposta.status, 200);
  assert.deepEqual(senhas, [{ usuarioId: 'usuario-7', senha: 'outra-senha-escolhida' }]);
  assert.deepEqual(consumidos, ['usuario-7']);
});

Deno.test('D-1039 · primeiro-acesso leva o aparelho e o agente do navegador até o consumo do código', async () => {
  const { chamar, aparelhos } = montar({ situacao: 'ok', usuarioId: 'usuario-7' });
  const resposta = await chamar(
    { ...PEDIDO, aparelhoId: 'aparelho-0190f3a2' },
    { 'x-forwarded-for': '203.0.113.10', 'user-agent': 'Mozilla/5.0 (Linux; Android 10) Navegador de teste' },
  );
  assert.equal(resposta.status, 200);
  assert.deepEqual(aparelhos, [
    { aparelhoId: 'aparelho-0190f3a2', agente: 'Mozilla/5.0 (Linux; Android 10) Navegador de teste' },
  ]);
});

Deno.test('D-1039 · primeiro-acesso sem aparelho nem agente registra os dois vazios', async () => {
  const { chamar, aparelhos } = montar({ situacao: 'ok', usuarioId: 'usuario-7' });
  const resposta = await chamar(PEDIDO);
  assert.equal(resposta.status, 200);
  assert.deepEqual(aparelhos, [{ aparelhoId: null, agente: null }]);
});

Deno.test('primeiro-acesso recusado não grava senha nenhuma', async () => {
  const { chamar, senhas, consumidos } = montar({ situacao: 'vencido' });
  const resposta = await chamar(PEDIDO);
  assert.equal(resposta.status, 422);
  assert.deepEqual(senhas, []);
  assert.deepEqual(consumidos, []);
});

Deno.test(
  'primeiro-acesso devolve o mesmo erro para usuário desconhecido, código errado, espera e vencido',
  async () => {
    const decisoes: DecisaoDoPrimeiroAcesso[] = [
      { situacao: 'desconhecido' },
      { situacao: 'aguarde' },
      { situacao: 'vencido' },
      {
        situacao: 'recusado',
        usuarioId: 'usuario-1',
        donoId: 'dono',
        fazendaId: 'fazenda-1',
        ocorrencia: 'primeiro-acesso:1',
        avisar: false,
      },
    ];
    for (const decisao of decisoes) {
      const { chamar } = montar(decisao);
      const resposta = await chamar(PEDIDO);
      assert.equal(resposta.status, 422);
      assert.deepEqual(resposta.corpo, { ok: false, erros: [{ codigo: 'primeiro_acesso_recusado' }] });
    }
  },
);

Deno.test('primeiro-acesso recusa código fora do formato na entrada', async () => {
  const { chamar } = montar({ situacao: 'ok', usuarioId: 'usuario-1' });
  const resposta = await chamar({ ...PEDIDO, codigo: '12345' });
  assert.equal(resposta.status, 400);
});

Deno.test('primeiro-acesso avisa o dono no quinto erro e mantém o código', async () => {
  const { chamar, consumidos, avisos } = montar({
    situacao: 'recusado',
    usuarioId: 'usuario-1',
    donoId: 'dono',
    fazendaId: 'fazenda-1',
    ocorrencia: 'primeiro-acesso:1',
    avisar: true,
  });
  const resposta = await chamar(PEDIDO);
  assert.equal(resposta.status, 422);
  assert.deepEqual(avisos, ['usuario-1']);
  assert.deepEqual(consumidos, []);
});

Deno.test('primeiro-acesso usa o IP do proxy, não o X-Forwarded-For forjado pelo cliente', async () => {
  const { chamar, recebidos } = montar({ situacao: 'ok', usuarioId: 'usuario-1' });
  await chamar(PEDIDO, { 'x-forwarded-for': 'forjado-1, 198.51.100.7' });
  await chamar(PEDIDO, { 'x-forwarded-for': 'forjado-2, 198.51.100.7' });
  await chamar(PEDIDO, { 'cf-connecting-ip': '192.0.2.10', 'x-forwarded-for': 'forjado-3, 198.51.100.7' });
  assert.deepEqual(
    recebidos.map((pedido) => pedido.redeHash),
    ['rede:198.51.100.7', 'rede:198.51.100.7', 'rede:192.0.2.10'],
  );
});

Deno.test('primeiro-acesso mantém o tempo mínimo quando algo lança', async () => {
  const servidor = {
    resumirRede: () => Promise.reject(new Error('falha de rede')),
    primeiroAcesso: () => Promise.resolve({ ok: true as const, valor: { concluido: true as const } }),
  } satisfies Pick<ServidorDePessoasSemEmail, 'primeiroAcesso' | 'resumirRede'>;
  const manipular = criarManipuladorPublico(definirPrimeiroAcesso(servidor), criarDependenciasEmMemoria());
  const inicio = performance.now();
  const resposta = await manipular(
    new Request('http://local/primeiro-acesso', { method: 'POST', body: JSON.stringify(PEDIDO) }),
  );
  const decorrido = performance.now() - inicio;
  assert.equal(resposta.status, 500);
  assert.ok(decorrido >= 290);
});

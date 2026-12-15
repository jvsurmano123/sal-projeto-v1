import assert from 'node:assert/strict';
import {
  criarPessoaSemEmail,
  type CofreDeCredenciais,
  type ContasDeAcesso,
  type PedidoDeGravacaoDaPessoaSemEmail,
  type RepositorioDePessoasSemEmail,
} from '@central/aplicacao';
import { esquemaDaPessoaSemEmailCriada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { falha, paraInstante, sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import {
  AGORA,
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirCriarPessoaSemEmail } from './criarPessoaSemEmail.ts';

const CODIGO_SORTEADO = '482913';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaPessoaSemEmailCriada);

const CONSULTOR_DE_OUTRA_CARTEIRA: PerfilDeTeste = {
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: '0190f3a2-7c4e-7a10-9b1d-0000000000fb' }],
  equipeMaxima: ['consultor'],
};

const DONO_SEM_EMAIL = {
  fazendaId: FAZENDA_DA_CARTEIRA,
  nome: 'Seu Joaquim da Silva',
  nomeDeUsuario: 'joaquim.dono',
  perfil: 'admin',
  retiros: [],
};

function montar(perfil: PerfilDeTeste) {
  const gravadas: PedidoDeGravacaoDaPessoaSemEmail[] = [];
  const contasCriadas = new Map<string, string>();
  const contas: ContasDeAcesso = {
    criarConta: (email) => {
      if (contasCriadas.has(email)) return Promise.resolve(falha({ codigo: 'conta_existente' as const }));
      const id = `0190f3a2-7c4e-7a10-9b1d-${String(contasCriadas.size + 1).padStart(12, '0')}`;
      contasCriadas.set(email, id);
      return Promise.resolve(sucesso(id));
    },
    entrar: () => Promise.resolve(falha({ codigo: 'senha_invalida' as const })),
    desfazerConta: () => Promise.resolve(),
  };
  const pessoas: RepositorioDePessoasSemEmail = {
    criar: (pedido) => {
      gravadas.push(pedido);
      return Promise.resolve(sucesso(null));
    },
    trocarCodigo: () => Promise.resolve(sucesso(null)),
    consumirCodigo: () => Promise.resolve(sucesso(null)),
    lerPessoa: () => Promise.resolve(sucesso(null)),
    lerAlcance: () => Promise.resolve(sucesso({ ativa: true, emOutraFazenda: false, daEquipeMaxima: false })),
  };
  const cofre: CofreDeCredenciais = {
    sortearSenha: () => Promise.resolve('senha-sorteada-no-servidor'),
    sortearCodigo: () => CODIGO_SORTEADO,
    resumirCodigo: (codigo) =>
      Promise.resolve(`resumo-${codigo.replace(/\d/g, (digito) => String(9 - Number(digito)))}`),
    resumirRede: (rede) => Promise.resolve(`rede-${String(rede.length)}`),
  };
  const relogio = { agora: () => paraInstante(Date.parse(AGORA)) };
  const autor: UsuarioParaAutorizar = { id: '0190f3a2-7c4e-7a10-9b1d-0000000000c1', ...perfil };
  const funcao = definirCriarPessoaSemEmail(
    { criarPessoa: criarPessoaSemEmail({ pessoas, contas, cofre, relogio }) },
    () => Promise.resolve(autor),
  );
  return { funcao, gravadas };
}

Deno.test('D-1003 · D-986 · B4 · o consultor cria o dono sem e-mail e recebe o código uma vez só', async (t) => {
  await t.step('consultor responsável: 200 com o usuário e o código; o banco guarda só o resumo', async () => {
    const { funcao, gravadas } = montar(CONSULTOR_DA_FAZENDA);
    const { status, corpo } = await chamarFuncao(funcao, DONO_SEM_EMAIL);
    assert.equal(status, 200);
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.deepEqual(corpo, { ok: true, dados: { nomeDeUsuario: 'joaquim.dono', codigo: CODIGO_SORTEADO } });
    assert.equal(gravadas.length, 1);
    const [gravada] = gravadas;
    assert.ok(gravada);
    assert.equal(gravada.pessoa.perfil, 'admin');
    assert.deepEqual(gravada.pessoa.retiros, []);
    assert.notEqual(gravada.codigoHash, CODIGO_SORTEADO);
    assert.equal(JSON.stringify(gravadas).includes(CODIGO_SORTEADO), false);
  });

  await t.step('pedir de novo o mesmo dono não devolve outro código: 422 usuario_em_uso e nada gravado', async () => {
    const { funcao, gravadas } = montar(CONSULTOR_DA_FAZENDA);
    await chamarFuncao(funcao, DONO_SEM_EMAIL);
    const { status, corpo } = await chamarFuncao(funcao, DONO_SEM_EMAIL);
    assert.equal(status, 422);
    assert.equal(JSON.stringify(corpo).includes('usuario_em_uso'), true);
    assert.equal(JSON.stringify(corpo).includes(CODIGO_SORTEADO), false);
    assert.equal(gravadas.length, 1);
  });

  await t.step('o admin não recebe retiro: 422', async () => {
    const { funcao, gravadas } = montar(CONSULTOR_DA_FAZENDA);
    const { status } = await chamarFuncao(funcao, {
      ...DONO_SEM_EMAIL,
      retiros: ['0190f3a2-7c4e-7a10-9b1d-0000000000a1'],
    });
    assert.equal(status, 422);
    assert.equal(gravadas.length, 0);
  });

  for (const [quem, perfil] of [
    ['gerente da fazenda', GERENTE_DA_FAZENDA],
    ['consultor de outra carteira', CONSULTOR_DE_OUTRA_CARTEIRA],
  ] as const) {
    await t.step(`${quem} não cria o dono: 403 e nenhum código`, async () => {
      const { funcao, gravadas } = montar(perfil);
      const { status, corpo } = await chamarFuncao(funcao, DONO_SEM_EMAIL);
      assert.equal(status, 403);
      assert.equal(JSON.stringify(corpo).includes(CODIGO_SORTEADO), false);
      assert.equal(gravadas.length, 0);
    });
  }
});

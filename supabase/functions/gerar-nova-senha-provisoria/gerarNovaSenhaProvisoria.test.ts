import assert from 'node:assert/strict';
import {
  criarGerarNovaSenhaProvisoria,
  type CofreDeCredenciais,
  type PessoaSemEmail,
  type RepositorioDePessoasSemEmail,
} from '@central/aplicacao';
import { esquemaDaNovaSenhaProvisoriaGerada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { falha, paraInstante, sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { TOKEN_SO_COM_A_SENHA } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import {
  AGORA,
  chamarFuncao,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerarNovaSenhaProvisoria } from './gerarNovaSenhaProvisoria.ts';

const CODIGO_NOVO = '730241';
const PESSOA_ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaNovaSenhaProvisoriaGerada);

const ADMIN_DA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'admin', retiros: [] }],
  equipeMaxima: [],
};

const PESSOA: PessoaSemEmail = {
  usuarioId: PESSOA_ID,
  fazendaId: FAZENDA_DA_CARTEIRA,
  nome: 'Zé do Cocho',
  nomeDeUsuario: 'ze.cocho',
  emailInterno: 'ze.cocho@sem-email.central.invalid',
  perfil: 'vaqueiro',
  retiros: [],
};

const PEDIDO = { fazendaId: FAZENDA_DA_CARTEIRA, usuarioId: PESSOA_ID };

type Opcoes = {
  readonly sessoesFalham?: boolean;
  readonly emOutraFazenda?: boolean;
  readonly daEquipeMaxima?: boolean;
  readonly inativa?: boolean;
};

function montar(perfil: PerfilDeTeste, opcoes: Opcoes = {}) {
  const passos: string[] = [];
  const codigosGravados: string[] = [];
  const pessoas: RepositorioDePessoasSemEmail = {
    criar: () => Promise.resolve(sucesso(null)),
    trocarCodigo: (usuarioId, codigoHash) => {
      passos.push(`codigo:${usuarioId}`);
      codigosGravados.push(codigoHash);
      return Promise.resolve(sucesso(null));
    },
    consumirCodigo: () => Promise.resolve(sucesso(null)),
    lerPessoa: (fazendaId, usuarioId) =>
      Promise.resolve(sucesso(fazendaId === PESSOA.fazendaId && usuarioId === PESSOA.usuarioId ? PESSOA : null)),
    lerAlcance: () =>
      Promise.resolve(
        sucesso({
          ativa: opcoes.inativa !== true,
          emOutraFazenda: opcoes.emOutraFazenda === true,
          daEquipeMaxima: opcoes.daEquipeMaxima === true,
        }),
      ),
  };
  const contas = {
    criarConta: () => Promise.resolve(falha({ codigo: 'conta_existente' as const })),
    entrar: () => Promise.resolve(falha({ codigo: 'senha_invalida' as const })),
    desfazerConta: () => Promise.resolve(),
    atualizarSenha: (usuarioId: string) => {
      passos.push(`senha:${usuarioId}`);
      return Promise.resolve(sucesso(null));
    },
    encerrarSessoes: (usuarioId: string) => {
      passos.push(`sessoes:${usuarioId}`);
      return Promise.resolve(
        opcoes.sessoesFalham === true ? falha({ codigo: 'falha_no_servidor' as const }) : sucesso(null),
      );
    },
  };
  const cofre: CofreDeCredenciais = {
    sortearSenha: () => Promise.resolve('senha-sorteada-no-servidor'),
    sortearCodigo: () => CODIGO_NOVO,
    resumirCodigo: (codigo) => Promise.resolve(`resumo-${codigo.split('').reverse().join('')}`),
    resumirRede: (rede) => Promise.resolve(`rede-${String(rede.length)}`),
  };
  const relogio = { agora: () => paraInstante(Date.parse(AGORA)) };
  const autor: UsuarioParaAutorizar = { id: '0190f3a2-7c4e-7a10-9b1d-0000000000c1', ...perfil };
  const funcao = definirGerarNovaSenhaProvisoria(
    { novaSenhaProvisoria: criarGerarNovaSenhaProvisoria({ pessoas, contas, cofre, relogio }) },
    () => Promise.resolve(autor),
  );
  return { funcao, passos, codigosGravados };
}

Deno.test('B3 · gerar nova senha provisória', async (t) => {
  await t.step('admin da fazenda: 200 com o código uma vez; senha, sessões e código nessa ordem', async () => {
    const { funcao, passos, codigosGravados } = montar(ADMIN_DA_FAZENDA);
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 200);
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.deepEqual(corpo, { ok: true, dados: { codigo: CODIGO_NOVO } });
    assert.deepEqual(passos, [`senha:${PESSOA_ID}`, `sessoes:${PESSOA_ID}`, `codigo:${PESSOA_ID}`]);
    assert.equal(codigosGravados.length, 1);
    assert.equal(codigosGravados.includes(CODIGO_NOVO), false);
  });

  await t.step('gerente da fazenda: 403, nenhum código e nada trocado', async () => {
    const { funcao, passos } = montar(GERENTE_DA_FAZENDA);
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 403);
    assert.equal(JSON.stringify(corpo).includes(CODIGO_NOVO), false);
    assert.deepEqual(passos, []);
  });

  await t.step('sessão só com a senha, sem o segundo fator: 403 segundo_fator_pendente e nada trocado', async () => {
    const { funcao, passos } = montar(ADMIN_DA_FAZENDA);
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO, TOKEN_SO_COM_A_SENHA);
    assert.equal(status, 403);
    assert.equal(JSON.stringify(corpo).includes('segundo_fator_pendente'), true);
    assert.deepEqual(passos, []);
  });

  await t.step('pessoa de outra fazenda: não troca senha nem devolve código', async () => {
    const { funcao, passos } = montar(ADMIN_DA_FAZENDA);
    const { status, corpo } = await chamarFuncao(funcao, {
      ...PEDIDO,
      usuarioId: '0190f3a2-7c4e-7a10-9b1d-0000000000d9',
    });
    assert.notEqual(status, 200);
    assert.equal(JSON.stringify(corpo).includes(CODIGO_NOVO), false);
    assert.deepEqual(passos, []);
  });

  await t.step('pessoa também na fazenda B: o admin da A recebe pessoa_em_outra_fazenda e nada é trocado', async () => {
    const { funcao, passos } = montar(ADMIN_DA_FAZENDA, { emOutraFazenda: true });
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.notEqual(status, 200);
    assert.equal(JSON.stringify(corpo).includes('pessoa_em_outra_fazenda'), true);
    assert.equal(JSON.stringify(corpo).includes(CODIGO_NOVO), false);
    assert.deepEqual(passos, []);
  });

  await t.step('alvo da equipe Máxima: pessoa_da_equipe_maxima e nada é trocado', async () => {
    const { funcao, passos } = montar(ADMIN_DA_FAZENDA, { daEquipeMaxima: true });
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.notEqual(status, 200);
    assert.equal(JSON.stringify(corpo).includes('pessoa_da_equipe_maxima'), true);
    assert.equal(JSON.stringify(corpo).includes(CODIGO_NOVO), false);
    assert.deepEqual(passos, []);
  });

  await t.step('pessoa inativa: pessoa_inativa e nada é trocado', async () => {
    const { funcao, passos } = montar(ADMIN_DA_FAZENDA, { inativa: true });
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.notEqual(status, 200);
    assert.equal(JSON.stringify(corpo).includes('pessoa_inativa'), true);
    assert.deepEqual(passos, []);
  });

  await t.step('sessões que não encerram: falha e o código antigo continua sem troca', async () => {
    const { funcao, passos } = montar(ADMIN_DA_FAZENDA, { sessoesFalham: true });
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.notEqual(status, 200);
    assert.equal(JSON.stringify(corpo).includes(CODIGO_NOVO), false);
    assert.deepEqual(passos, [`senha:${PESSOA_ID}`, `sessoes:${PESSOA_ID}`]);
  });
});

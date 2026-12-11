import assert from 'node:assert/strict';
import { z } from 'zod';
import { esquemaDeFalhaDaFuncao, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { criarManipulador, type DefinicaoDaFuncao } from './manipulador.ts';
import { falhaNaFuncao } from './resposta.ts';
import {
  criarDependenciasEmMemoria,
  DURACAO_DE_TESTE_EM_MS,
  ID_DA_REQUISICAO_DE_TESTE,
  TOKEN_SO_COM_A_SENHA,
  TOKEN_VALIDO,
  USUARIO_DE_TESTE,
  type OpcoesDasDependenciasEmMemoria,
} from './testes/dependenciasEmMemoria.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const esquemaDaEntrada = z.strictObject({ fazendaId: z.uuid(), sacos: z.number().int().positive() });
const esquemaDaSaida = z.strictObject({ sacos: z.number(), usuarioId: z.string() });
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaSaida);

const funcaoDeTeste: DefinicaoDaFuncao<z.infer<typeof esquemaDaEntrada>, z.infer<typeof esquemaDaSaida>> = {
  nome: 'lancar-de-teste',
  entrada: esquemaDaEntrada,
  executar: ({ sacos }, { usuario, log }) => {
    log.com({ fazendaId: FAZENDA }).depurar('executando');
    if (sacos === 403)
      return Promise.resolve(falha(falhaNaFuncao('sem_permissao', { codigo: 'sem_vinculo_com_a_fazenda' })));
    if (sacos === 409)
      return Promise.resolve(falha(falhaNaFuncao('conflito_de_versao', { codigo: 'versao_desatualizada' })));
    if (sacos === 422)
      return Promise.resolve(falha(falhaNaFuncao('regra', { codigo: 'acima_do_maximo', campo: 'sacos' })));
    if (sacos === 500) return Promise.reject(new TypeError('cpf 123.456.789-00 vazou'));
    return Promise.resolve(sucesso({ sacos, usuarioId: usuario.id }));
  },
};

type Pedido = {
  readonly metodo?: string;
  readonly token?: string;
  readonly corpo?: string;
  readonly cabecalhos?: Record<string, string>;
};

function pedido({ metodo = 'POST', token = TOKEN_VALIDO, corpo, cabecalhos = {} }: Pedido = {}): Request {
  const corpoPadrao = JSON.stringify({ fazendaId: FAZENDA, sacos: 9 });
  return new Request('http://local/lancar-de-teste', {
    method: metodo,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...cabecalhos },
    ...(metodo === 'GET' || metodo === 'OPTIONS' ? {} : { body: corpo ?? corpoPadrao }),
  });
}

function comSacos(sacos: number): Pedido {
  return { corpo: JSON.stringify({ fazendaId: FAZENDA, sacos }) };
}

async function chamar(entrada?: Pedido, opcoes?: OpcoesDasDependenciasEmMemoria) {
  const dependencias = criarDependenciasEmMemoria(opcoes);
  const resposta = await criarManipulador(funcaoDeTeste, dependencias)(pedido(entrada));
  const texto = await resposta.text();
  const corpo: unknown = texto ? JSON.parse(texto) : undefined;
  return { resposta, corpo, texto, linhas: dependencias.linhas, errosRastreados: dependencias.errosRastreados };
}

Deno.test('ENG-103 · ENG-156 · contrato do manipulador das Edge Functions', async (t) => {
  await t.step('entrada válida: 200 com { ok: true, dados } no formato da resposta', async () => {
    const { resposta, corpo } = await chamar();

    assert.equal(resposta.status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { sacos: 9, usuarioId: USUARIO_DE_TESTE.id } });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(resposta.headers.get('x-requisicao-id'), ID_DA_REQUISICAO_DE_TESTE);
    assert.equal(resposta.headers.get('access-control-allow-origin'), '*');
  });

  await t.step('corpo que não é JSON: 400 com corpo_invalido', async () => {
    const { resposta, corpo } = await chamar({ corpo: '{sacos:' });

    assert.equal(resposta.status, 400);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'corpo_invalido' }] });
  });

  await t.step('entrada inválida: 400 com um erro por campo, com o campo e o código do problema', async () => {
    const { resposta, corpo } = await chamar({ corpo: JSON.stringify({ fazendaId: 'x', sacos: -1 }) });

    assert.equal(resposta.status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [
        { codigo: 'campo_invalido', campo: 'fazendaId', detalhe: 'invalid_format' },
        { codigo: 'campo_invalido', campo: 'sacos', detalhe: 'too_small' },
      ],
    });
  });

  await t.step('entrada que não é objeto: 400 com entrada_invalida, sem campo', async () => {
    const { resposta, corpo } = await chamar({ corpo: '[1, 2]' });

    assert.equal(resposta.status, 400);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'entrada_invalida', detalhe: 'invalid_type' }] });
  });

  await t.step('ENG-171 · sem token ou com token recusado: 401, antes de ler a entrada', async () => {
    for (const entrada of [{ token: '' }, { token: 'token-falso' }, { token: '', corpo: '{sacos:' }]) {
      const { resposta, corpo } = await chamar(entrada);
      assert.equal(resposta.status, 401);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'nao_autenticado' }] });
    }
  });

  await t.step(
    'D-740 · equipe Máxima só com a senha (aal1): 403 segundo_fator_pendente, antes de ler a entrada',
    async () => {
      for (const corpoDoPedido of [undefined, '{sacos:']) {
        const { resposta, corpo, linhas } = await chamar({
          token: TOKEN_SO_COM_A_SENHA,
          ...(corpoDoPedido ? { corpo: corpoDoPedido } : {}),
        });
        assert.equal(resposta.status, 403);
        assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'segundo_fator_pendente' }] });
        assert.deepEqual(
          linhas.map(({ nivel, usuario_id, status }) => [nivel, usuario_id, status]),
          [['aviso', USUARIO_DE_TESTE.id, 403]],
        );
      }
    },
  );

  await t.step(
    'D-942 · D-986 · pessoa desativada com token ainda válido: 403 pessoa_desativada, sem executar nada',
    async () => {
      const consultadas: string[] = [];
      for (const token of [TOKEN_VALIDO, TOKEN_SO_COM_A_SENHA]) {
        const { resposta, corpo } = await chamar(
          { token },
          {
            pessoaAtiva: (usuarioId) => {
              consultadas.push(usuarioId);
              return Promise.resolve(false);
            },
          },
        );
        assert.equal(resposta.status, 403);
        assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'pessoa_desativada' }] });
      }
      assert.deepEqual(consultadas, [USUARIO_DE_TESTE.id, USUARIO_DE_TESTE.id]);
    },
  );

  await t.step(
    'D-942 · banco com defeito ao conferir se a pessoa está ativa: 500, nunca grava sem conferir',
    async () => {
      const { resposta, corpo } = await chamar(undefined, {
        pessoaAtiva: () => Promise.reject(new TypeError('banco fora')),
      });
      assert.equal(resposta.status, 500);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'defeito_interno' }] });
    },
  );

  await t.step('D-740 · usuário da fazenda só com a senha (aal1) segue normalmente', async () => {
    const { resposta, corpo } = await chamar(
      { token: TOKEN_SO_COM_A_SENHA },
      { exigeSegundoFator: () => Promise.resolve(false) },
    );

    assert.equal(resposta.status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { sacos: 9, usuarioId: USUARIO_DE_TESTE.id } });
  });

  await t.step('D-740 · banco com defeito ao consultar o segundo fator: 500, nunca grava sem conferir', async () => {
    const { resposta, corpo, linhas } = await chamar(
      { token: TOKEN_SO_COM_A_SENHA },
      { exigeSegundoFator: () => Promise.reject(new TypeError('banco fora')) },
    );

    assert.equal(resposta.status, 500);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'defeito_interno' }] });
    assert.equal(
      linhas.some(({ nivel }) => nivel === 'debug'),
      false,
    );
  });

  await t.step('sem permissão: 403; conflito de versão: 409; regra do domínio: 422', async () => {
    const esperados = [
      [403, 'sem_vinculo_com_a_fazenda'],
      [409, 'versao_desatualizada'],
      [422, 'acima_do_maximo'],
    ] as const;
    for (const [status, codigo] of esperados) {
      const { resposta, corpo, errosRastreados } = await chamar(comSacos(status));
      assert.equal(resposta.status, status);
      assert.equal(esquemaDeFalhaDaFuncao.parse(corpo).erros[0]?.codigo, codigo);
      assert.equal(errosRastreados.length, 0);
    }
  });

  await t.step('defeito: 500 com defeito_interno, sem pilha nem mensagem do erro na resposta', async () => {
    const { resposta, corpo, texto, errosRastreados } = await chamar(comSacos(500));

    assert.equal(resposta.status, 500);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'defeito_interno' }] });
    assert.equal(texto.includes('cpf'), false);
    assert.equal(errosRastreados.length, 1);
    const [primeiroErro] = errosRastreados;
    assert.ok(primeiroErro !== undefined);
    assert.deepEqual(primeiroErro.contexto, {
      funcao: 'lancar-de-teste',
      requisicaoId: ID_DA_REQUISICAO_DE_TESTE,
    });
    assert.ok(primeiroErro.erro instanceof TypeError);
  });

  await t.step('método diferente de POST: 405', async () => {
    const { resposta, corpo } = await chamar({ metodo: 'GET' });

    assert.equal(resposta.status, 405);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'metodo_nao_permitido' }] });
  });

  await t.step('preflight OPTIONS: 204 sem autenticação e sem log', async () => {
    const { resposta, linhas } = await chamar({ metodo: 'OPTIONS', token: '' });

    assert.equal(resposta.status, 204);
    assert.equal(resposta.headers.get('access-control-allow-methods'), 'POST, OPTIONS');
    assert.deepEqual(linhas, []);
  });
});

Deno.test('ENG-150 · ENG-151 · o manipulador registra cada requisição em JSON, sem dado pessoal', async (t) => {
  const cabecalhos = { 'x-central-origem': 'app', 'x-central-versao-app': '1.4.0', 'x-central-aparelho-id': 'ap-7' };

  await t.step('requisição atendida: linha info com usuário, status, duração e cabeçalhos do app', async () => {
    const { linhas } = await chamar({ cabecalhos });

    assert.deepEqual(linhas.at(-1), {
      nivel: 'info',
      mensagem: 'requisição atendida',
      funcao: 'lancar-de-teste',
      requisicao_id: ID_DA_REQUISICAO_DE_TESTE,
      usuario_id: USUARIO_DE_TESTE.id,
      fazenda_id: null,
      evento_id: null,
      origem: 'app',
      versao_app: '1.4.0',
      aparelho_id: 'ap-7',
      duracao_ms: DURACAO_DE_TESTE_EM_MS,
      status: 200,
      erro_tipo: null,
    });
  });

  await t.step('a função registra o que acontece pelo log do contexto, já com o usuário', async () => {
    const { linhas } = await chamar();

    assert.deepEqual(
      linhas.map(({ nivel, usuario_id, fazenda_id }) => [nivel, usuario_id, fazenda_id]),
      [
        ['debug', USUARIO_DE_TESTE.id, FAZENDA],
        ['info', USUARIO_DE_TESTE.id, null],
      ],
    );
  });

  await t.step('recusa vira aviso e defeito vira erro com o tipo do erro, sem a mensagem', async () => {
    const recusa = await chamar({ token: '' });
    const defeito = await chamar(comSacos(500));

    assert.deepEqual([recusa.linhas.at(-1)?.nivel, recusa.linhas.at(-1)?.status], ['aviso', 401]);
    assert.deepEqual(
      [defeito.linhas.at(-1)?.nivel, defeito.linhas.at(-1)?.status, defeito.linhas.at(-1)?.erro_tipo],
      ['erro', 500, 'TypeError'],
    );
    assert.equal(JSON.stringify(defeito.linhas).includes('cpf'), false);
  });

  await t.step('o token nunca aparece no log e cabeçalho longo demais vira null', async () => {
    const { linhas } = await chamar({ cabecalhos: { 'x-central-aparelho-id': 'a'.repeat(101) } });

    assert.equal(JSON.stringify(linhas).includes(TOKEN_VALIDO), false);
    assert.equal(linhas.at(-1)?.aparelho_id, null);
  });
});

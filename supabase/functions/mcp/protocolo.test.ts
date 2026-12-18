import assert from 'node:assert/strict';
import { esquemaSemEntrada, type ChamadaDoAgente } from '@central/contratos';
import { sucesso } from '@central/dominio';
import type { DependenciasDoAgente } from '../_compartilhado/agente.ts';
import type { LinhaDeLog } from '../_compartilhado/log.ts';
import {
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  GESTOR,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import {
  montarServidorDaPastagemExtraEmMemoria,
  PLUVIOMETRO_DA_FAZENDA,
} from '../_compartilhado/testes/pastagemExtraEmMemoria.ts';
import { definirRegistrarChuva } from '../registrar-chuva/registrarChuva.ts';
import { criarFerramenta, daFuncao, visivelPara, type FerramentaDoAgente, type Visibilidade } from './ferramentas.ts';
import { criarManipuladorDoMcp, sessaoDoAgente } from './protocolo.ts';

const URL_DO_SUPABASE = 'http://kong:8000';
const USUARIO = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const APP = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const SESSAO = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const CHAVE_GERADA = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const METADADOS = `${URL_DO_SUPABASE}/functions/v1/mcp/.well-known/oauth-protected-resource`;
const VERSAO_DO_PROTOCOLO = '2025-11-25';

type Opcoes = {
  readonly perfil?: PerfilDeTeste;
  readonly ativa?: boolean;
  readonly daMaxima?: boolean;
  readonly vinculada?: boolean;
};

function base64url(texto: string): string {
  return btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tokenDe(reivindicacoes: Record<string, string>): string {
  return `cabecalho.${base64url(JSON.stringify(reivindicacoes))}.assinatura`;
}

const TOKEN_DO_AGENTE = tokenDe({ sub: USUARIO, aal: 'aal1', client_id: APP, session_id: SESSAO });
const TOKEN_DO_APP = tokenDe({ sub: USUARIO, aal: 'aal2', session_id: SESSAO });
const TOKEN_INVALIDO = 'token-que-nao-vale';

function montar(catalogo: ReadonlyArray<FerramentaDoAgente>, opcoes: Opcoes = {}) {
  const diario: ChamadaDoAgente[] = [];
  const linhas: LinhaDeLog[] = [];
  const erros: unknown[] = [];
  const perfil = opcoes.perfil ?? CONSULTOR_DA_FAZENDA;
  const dependencias: DependenciasDoAgente = {
    urlDoSupabase: URL_DO_SUPABASE,
    verificarSessao: (token) =>
      Promise.resolve(token === TOKEN_INVALIDO ? undefined : { id: USUARIO, nivelDaSessao: 'aal1' as const }),
    pessoaAtiva: () => Promise.resolve(opcoes.ativa ?? true),
    exigeSegundoFator: () => Promise.resolve(opcoes.daMaxima ?? false),
    vincularSessao: () => Promise.resolve(opcoes.vinculada ?? false),
    lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }),
    registrarChamada: (chamada) => {
      diario.push(chamada);
      return Promise.resolve();
    },
    escreverLog: (linha) => {
      linhas.push(linha);
    },
    rastrearErro: {
      capturar: (erro) => {
        erros.push(erro);
        return Promise.resolve(undefined);
      },
    },
    agoraEmMs: () => 0,
    novoIdDeRequisicao: () => 'requisicao-1',
    gerarId: () => CHAVE_GERADA,
  };
  return { manipulador: criarManipuladorDoMcp(dependencias, catalogo), diario, linhas, erros };
}

function pedido(corpo: unknown, token: string | null = TOKEN_DO_AGENTE, metodo = 'POST'): Request {
  return new Request('http://local/mcp', {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': VERSAO_DO_PROTOCOLO,
      ...(token === null ? {} : { authorization: `Bearer ${token}` }),
    },
    ...(metodo === 'POST' ? { body: JSON.stringify(corpo) } : {}),
  });
}

function chamada(nome: string, argumentos: Record<string, unknown> = {}) {
  return { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: nome, arguments: argumentos } };
}

const LISTAR = { jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} };

async function corpoDe(resposta: Response): Promise<Record<string, unknown>> {
  const json: unknown = await resposta.json();
  assert.ok(typeof json === 'object' && json !== null && !Array.isArray(json));
  return Object.fromEntries(Object.entries(json));
}

async function resultadoDe(resposta: Response): Promise<Record<string, unknown>> {
  const { result } = await corpoDe(resposta);
  assert.ok(typeof result === 'object' && result !== null);
  return Object.fromEntries(Object.entries(result));
}

async function nomesListados(resposta: Response): Promise<string[]> {
  const { tools } = await resultadoDe(resposta);
  assert.ok(Array.isArray(tools));
  return tools.map((ferramenta: unknown) => String(Reflect.get(Object(ferramenta), 'name')));
}

function textoDoResultado(resultado: Record<string, unknown>): string {
  const conteudo = resultado['content'];
  assert.ok(Array.isArray(conteudo));
  return String(Reflect.get(Object(conteudo[0]), 'text'));
}

function ferramentaSimples(nome: string, visivel: Visibilidade = visivelPara.todos): FerramentaDoAgente {
  return criarFerramenta({ nome, titulo: nome, descricao: nome, leitura: true, visivel }, esquemaSemEntrada, () =>
    Promise.resolve(sucesso({ nome })),
  );
}

const CATALOGO_POR_NIVEL = [
  ferramentaSimples('de_todos'),
  ferramentaSimples('da_gestao', visivelPara.naMaxima('gestao')),
  ferramentaSimples('do_campo_da_fazenda', visivelPara.naFazenda('campo')),
  ferramentaSimples('da_rotina', visivelPara.naMaxima('rotina')),
];

Deno.test('ADR 0011 · descoberta OAuth do servidor MCP (RFC 9728)', async (t) => {
  await t.step('os metadados do recurso apontam para o Auth do projeto', async () => {
    const { manipulador } = montar([]);
    const resposta = await manipulador(
      new Request('http://local/mcp/.well-known/oauth-protected-resource', { method: 'GET' }),
    );
    assert.equal(resposta.status, 200);
    assert.deepEqual(await corpoDe(resposta), {
      resource: `${URL_DO_SUPABASE}/functions/v1/mcp`,
      authorization_servers: [`${URL_DO_SUPABASE}/auth/v1`],
      bearer_methods_supported: ['header'],
      resource_name: 'Central Máxima',
    });
  });

  await t.step('sem token: 401 com o endereço dos metadados no WWW-Authenticate', async () => {
    const { manipulador } = montar([]);
    const resposta = await manipulador(pedido(LISTAR, null));
    assert.equal(resposta.status, 401);
    assert.equal(resposta.headers.get('www-authenticate'), `Bearer resource_metadata="${METADADOS}"`);
  });

  await t.step('token que não vale: 401 invalid_token, para o app pedir de novo', async () => {
    const { manipulador } = montar([]);
    const resposta = await manipulador(pedido(LISTAR, TOKEN_INVALIDO));
    assert.equal(resposta.status, 401);
    assert.match(resposta.headers.get('www-authenticate') ?? '', /error="invalid_token"/);
  });
});

Deno.test('ENG-179 · D-1048 · só token de agente, de pessoa ativa, com o segundo fator da equipe Máxima', async (t) => {
  await t.step('a sessão do app (sem client_id) é recusada: 403 token_sem_app', async () => {
    const { manipulador } = montar([]);
    const resposta = await manipulador(pedido(LISTAR, TOKEN_DO_APP));
    assert.equal(resposta.status, 403);
    assert.equal((await corpoDe(resposta))['error'], 'token_sem_app');
  });

  await t.step('pessoa desativada: 403 e nada executado', async () => {
    const { manipulador, diario } = montar([ferramentaSimples('de_todos')], { ativa: false });
    const resposta = await manipulador(pedido(chamada('de_todos')));
    assert.equal(resposta.status, 403);
    assert.equal((await corpoDe(resposta))['error'], 'pessoa_desativada');
    assert.equal(diario.length, 0);
  });

  await t.step('equipe Máxima sem sessão confirmada: 401 para conectar de novo com o código', async () => {
    const { manipulador } = montar([], { daMaxima: true, vinculada: false });
    const resposta = await manipulador(pedido(LISTAR));
    assert.equal(resposta.status, 401);
    assert.match(resposta.headers.get('www-authenticate') ?? '', /error="invalid_token"/);
  });

  await t.step('equipe Máxima com a sessão confirmada: atende', async () => {
    const { manipulador } = montar([ferramentaSimples('de_todos')], { daMaxima: true, vinculada: true });
    const resposta = await manipulador(pedido(LISTAR));
    assert.equal(resposta.status, 200);
    assert.deepEqual(await nomesListados(resposta), ['de_todos']);
  });

  await t.step('as reivindicações do agente vêm do token', () => {
    assert.deepEqual(sessaoDoAgente(TOKEN_DO_AGENTE), { clienteOauthId: APP, sessaoId: SESSAO });
    assert.equal(sessaoDoAgente(TOKEN_DO_APP), undefined);
  });
});

Deno.test('MCP · aperto de mão e transporte sem estado', async (t) => {
  await t.step('initialize devolve o servidor da Central com ferramentas', async () => {
    const { manipulador } = montar([]);
    const resposta = await manipulador(
      pedido({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: VERSAO_DO_PROTOCOLO, capabilities: {}, clientInfo: { name: 'teste', version: '1' } },
      }),
    );
    assert.equal(resposta.status, 200);
    const resultado = await resultadoDe(resposta);
    assert.equal(resultado['protocolVersion'], VERSAO_DO_PROTOCOLO);
    assert.equal(Reflect.get(Object(resultado['serverInfo']), 'name'), 'central-maxima');
    assert.ok(Reflect.get(Object(resultado['capabilities']), 'tools') !== undefined);
  });

  await t.step('notificação sozinha: 202 sem corpo', async () => {
    const { manipulador } = montar([]);
    const resposta = await manipulador(pedido({ jsonrpc: '2.0', method: 'notifications/initialized' }));
    assert.equal(resposta.status, 202);
  });

  await t.step('GET não abre fluxo de eventos: 405', async () => {
    const { manipulador } = montar([]);
    const resposta = await manipulador(pedido(undefined, TOKEN_DO_AGENTE, 'GET'));
    assert.equal(resposta.status, 405);
  });
});

Deno.test('D-1046 · cada pessoa vê só as ferramentas do seu nível', async (t) => {
  for (const [nome, perfil, esperadas] of [
    ['consultor', CONSULTOR_DA_FAZENDA, ['de_todos', 'da_rotina']],
    ['gestor', GESTOR, ['de_todos', 'da_gestao', 'da_rotina']],
    ['gerente da fazenda', GERENTE_DA_FAZENDA, ['de_todos', 'do_campo_da_fazenda']],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, ReadonlyArray<string>]>) {
    await t.step(`${nome} lista ${esperadas.join(', ')}`, async () => {
      const { manipulador } = montar(CATALOGO_POR_NIVEL, { perfil });
      assert.deepEqual(await nomesListados(await manipulador(pedido(LISTAR))), [...esperadas]);
    });
  }

  await t.step('ferramenta fora do nível não roda, mesmo chamada pelo nome', async () => {
    const { manipulador, diario } = montar(CATALOGO_POR_NIVEL, { perfil: CONSULTOR_DA_FAZENDA });
    const resultado = await resultadoDe(await manipulador(pedido(chamada('da_gestao'))));
    assert.equal(resultado['isError'], true);
    assert.match(textoDoResultado(resultado), /ferramenta_indisponivel/);
    assert.equal(diario[0]?.resultado, 'sem_permissao');
  });
});

Deno.test('D-1045 · o agente faz direto pela mesma função do app, e a chamada vai para o diário', async (t) => {
  function catalogoDaChuva(perfil: PerfilDeTeste) {
    const cenario = montarServidorDaPastagemExtraEmMemoria(perfil);
    const ferramenta = daFuncao(
      { nome: 'registrar_chuva', titulo: 'Registrar chuva', descricao: 'chuva', visivel: visivelPara.todos },
      definirRegistrarChuva(cenario.servidor),
    );
    return { ...cenario, ferramenta };
  }

  const CHUVA = {
    fazendaId: FAZENDA_DA_CARTEIRA,
    dia: '2026-12-03',
    leituras: [{ pluviometroId: PLUVIOMETRO_DA_FAZENDA, milimetros: 4.5 }],
  };

  await t.step('a chave de idempotência sai do obrigatório e o servidor gera uma', () => {
    const { ferramenta } = catalogoDaChuva(CONSULTOR_DA_FAZENDA);
    assert.equal(ferramenta.esquemaJson.required?.includes('chave'), false);
    assert.ok('chave' in ferramenta.esquemaJson.properties);
  });

  await t.step('consultor com vínculo registra a chuva; o diário guarda app, sessão, fazenda e resultado', async () => {
    const { ferramenta, chuvasRegistradas } = catalogoDaChuva(CONSULTOR_DA_FAZENDA);
    const { manipulador, diario } = montar([ferramenta], { perfil: CONSULTOR_DA_FAZENDA });
    const resultado = await resultadoDe(await manipulador(pedido(chamada('registrar_chuva', CHUVA))));
    assert.equal(resultado['isError'], undefined);
    assert.equal(chuvasRegistradas().length, 1);
    assert.deepEqual(diario, [
      {
        usuarioId: USUARIO,
        clienteOauthId: APP,
        sessaoId: SESSAO,
        ferramenta: 'registrar_chuva',
        fazendaId: FAZENDA_DA_CARTEIRA,
        requisicaoId: 'requisicao-1',
        resultado: 'ok',
      },
    ]);
  });

  await t.step('gestor sem vínculo: a autorização do núcleo recusa e nada é gravado', async () => {
    const { ferramenta, chuvasRegistradas } = catalogoDaChuva(GESTOR);
    const { manipulador, diario } = montar([ferramenta], { perfil: GESTOR });
    const resultado = await resultadoDe(await manipulador(pedido(chamada('registrar_chuva', CHUVA))));
    assert.equal(resultado['isError'], true);
    assert.match(textoDoResultado(resultado), /não tem permissão/);
    assert.equal(chuvasRegistradas().length, 0);
    assert.equal(diario[0]?.resultado, 'sem_permissao');
  });

  await t.step('entrada fora do contrato: erro legível com o campo', async () => {
    const { ferramenta } = catalogoDaChuva(CONSULTOR_DA_FAZENDA);
    const { manipulador, diario } = montar([ferramenta], { perfil: CONSULTOR_DA_FAZENDA });
    const resultado = await resultadoDe(
      await manipulador(pedido(chamada('registrar_chuva', { ...CHUVA, dia: 'ontem' }))),
    );
    assert.equal(resultado['isError'], true);
    assert.match(textoDoResultado(resultado), /campo dia/);
    assert.equal(diario[0]?.resultado, 'entrada_invalida');
  });

  await t.step('defeito na ferramenta vira erro de ferramenta, rastreado, sem derrubar o servidor', async () => {
    const quebrada = criarFerramenta(
      { nome: 'quebrada', titulo: 'q', descricao: 'q', visivel: visivelPara.todos },
      esquemaSemEntrada,
      () => Promise.reject(new Error('falhou')),
    );
    const { manipulador, erros, diario } = montar([quebrada]);
    const resposta = await manipulador(pedido(chamada('quebrada')));
    assert.equal(resposta.status, 200);
    assert.equal((await resultadoDe(resposta))['isError'], true);
    assert.equal(erros.length, 1);
    assert.equal(diario[0]?.resultado, 'defeito');
  });
});

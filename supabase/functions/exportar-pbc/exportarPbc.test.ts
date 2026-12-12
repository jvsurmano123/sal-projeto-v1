import assert from 'node:assert/strict';
import { pbcDaFazenda, type LeituraDoPbc, type PastoDaTelaDePastagem } from '@central/aplicacao';
import { esquemaDeRespostaDaFuncao, esquemaDoPbcEmPdf } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ConteudoDoPbcEmPdf, ServidorDoPbcEmPdf } from '../_compartilhado/pbc.ts';
import { CONSULTOR_SEM_VINCULO } from '../_compartilhado/testes/cadastroEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirExportarPbc } from './exportarPbc.ts';

function pasto(ajustes: Partial<PastoDaTelaDePastagem>): PastoDaTelaDePastagem {
  return {
    id: 'p1',
    nome: 'Mata 01',
    retiro: 'Mata',
    areaHa: 100,
    areaEfetivaHa: 80,
    capim: 'Marandu',
    perfilDeCrescimento: 'sem base',
    lote: 'L-07',
    cabecas: 100,
    capacidadeUa: 120,
    lotacaoUaHa: 1.2,
    suporteUaHa: 1.5,
    semPesagem: 'nao',
    vedadoHaDias: null,
    ocupadoHaDias: null,
    cochos: 1,
    condicao: 'boa',
    nivelDeInfestacao: 2,
    perfilDeInvasoras: 'media',
    aguada: 'boa',
    cerca: 'boa',
    condicaoDaCerca: 'boa',
    poligono: [],
    ...ajustes,
  };
}

const LEITURA_DO_SERVIDOR: LeituraDoPbc = {
  hojeIso: '2026-12-10',
  fazenda: 'Fazenda Serra Dourada',
  cliente: 'Agropecuária de Teste',
  consultora: 'Consultora de Teste',
  pastos: [pasto({}), pasto({ id: 'p2', nome: 'Mata 02', lotacaoUaHa: 2 })],
  rebanho: { cabecas: 150, ua: 200, lotes: 2, semPesagem: 0, categorias: [{ nome: 'Vaca', cabecas: 150 }] },
  gmd: 0.5,
  mortalidade: { valor: 1, base: 150 },
  consumo: { real: 180, alvo: 200 },
  custo: { real: 0.5, planejado: 0.6, total: 12000 },
  suplementoKg: 3000,
  demandaDaSemanaKg: 210,
  chuva: { mm: 180, media: 200 },
  acoes: { abertas: 3, vencidas: 1, feitas: 2, total: 5 },
  alertasCriticos: 2,
  entregas: [],
  indice: [{ rotulo: 'cocho', percentual: 90 }],
  metas: [],
  abates: 10,
  arrobas: 180,
  notas: [
    { id: 'n1', visibilidade: 'publica', texto: 'Nota pública.', autor: 'Consultora', data: '01/12/2026' },
    { id: 'n2', visibilidade: 'privada', texto: 'Nota privada.', autor: 'Consultora', data: '02/12/2026' },
  ],
  linhaDeBase: { periodo: { situacao: 'sem_implantacao' }, comparacoes: [] },
};

const PBC_DO_SERVIDOR = pbcDaFazenda(LEITURA_DO_SERVIDOR);

const BLOCOS_FORJADOS = {
  periodo: '01/01/2026 – 31/12/2026',
  indiceDeExecucao: { valor: 100, palavra: 'Na meta', composicao: 'forjado' },
  antesEDepois: { linhaDeBase: 'forjada', itens: [] },
  blocos: [
    {
      titulo: '1 · Área e pastagem',
      numeros: [{ rotulo: 'Lotação', valor: '9,99', unidade: 'UA/ha', detalhe: null, emReais: 'nao' as const }],
    },
  ],
};

function montar(perfil: PerfilDeTeste, leitura: 'pronta' | 'sem_acesso' = 'pronta') {
  const gerados: ConteudoDoPbcEmPdf[] = [];
  const tokens: string[] = [];
  const servidor: ServidorDoPbcEmPdf = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    lerPbc: (_fazendaId, token) => {
      tokens.push(token);
      return Promise.resolve(
        leitura === 'pronta' ? sucesso(PBC_DO_SERVIDOR) : falha({ codigo: 'sem_vinculo_com_a_fazenda' }),
      );
    },
    gerarPdf: (conteudo) => {
      gerados.push(conteudo);
      return Promise.resolve(new TextEncoder().encode('PDF do PBC'));
    },
    agora: () => new Date('2026-12-10T12:00:00Z'),
  };
  return { funcao: definirExportarPbc(servidor), gerados, tokens };
}

const PEDIDO = { fazendaId: FAZENDA_DA_CARTEIRA, visao: 'equipe' };

function primeiro(gerados: ReadonlyArray<ConteudoDoPbcEmPdf>): ConteudoDoPbcEmPdf {
  const conteudo = gerados[0];
  assert.ok(conteudo);
  return conteudo;
}

function numerosDoPdf(conteudo: ConteudoDoPbcEmPdf) {
  return conteudo.blocos.flatMap((bloco) => bloco.numeros.map((numero) => `${numero.rotulo}=${numero.valor}`));
}

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoPbcEmPdf);

Deno.test('D-160 · D-162 · exportar-pbc monta o PDF com os números lidos no servidor', async (t) => {
  await t.step('os números vêm da leitura do servidor, com a sessão da pessoa, e o PDF volta em base64', async () => {
    const { funcao, gerados, tokens } = montar(CONSULTOR_DA_FAZENDA);
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { nome: 'pbc-fazenda-serra-dourada-2026-12-10.pdf', pdfEmBase64: btoa('PDF do PBC') },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(tokens.length, 1);
    const esperados = PBC_DO_SERVIDOR.blocos.flatMap((bloco) =>
      bloco.numeros.map((numero) => `${numero.rotulo}=${numero.valor}`),
    );
    assert.deepEqual(numerosDoPdf(primeiro(gerados)), esperados);
    assert.equal(primeiro(gerados).periodo, PBC_DO_SERVIDOR.periodo);
    assert.deepEqual(primeiro(gerados).indiceDeExecucao?.valor, PBC_DO_SERVIDOR.indiceDeExecucao.valor);
  });

  await t.step('blocos forjados no pedido são ignorados e não chegam ao PDF', async () => {
    const { funcao, gerados } = montar(CONSULTOR_DA_FAZENDA);
    const { status } = await chamarFuncao(funcao, { ...PEDIDO, pbc: BLOCOS_FORJADOS });
    assert.equal(status, 200);
    const numeros = numerosDoPdf(primeiro(gerados));
    assert.ok(numeros.includes('Lotação=1,60'));
    assert.ok(!numeros.includes('Lotação=9,99'));
    assert.notEqual(primeiro(gerados).periodo, BLOCOS_FORJADOS.periodo);
    assert.notEqual(primeiro(gerados).indiceDeExecucao?.composicao, 'forjado');
  });

  await t.step('D-162 · na visão do cliente sai sem índice, visões internas, nota privada e R$', async () => {
    const { funcao, gerados } = montar(CONSULTOR_DA_FAZENDA);
    assert.equal((await chamarFuncao(funcao, { ...PEDIDO, visao: 'cliente' })).status, 200);
    const conteudo = primeiro(gerados);
    assert.equal(conteudo.indiceDeExecucao, null);
    assert.deepEqual(conteudo.visoesInternas, []);
    assert.deepEqual(
      conteudo.notas.map((nota) => nota.texto),
      ['Nota pública.'],
    );
    assert.ok(!numerosDoPdf(conteudo).some((numero) => numero.startsWith('Custo real')));
  });

  await t.step('D-162 · quem é da fazenda pede a visão da equipe e recebe sem as visões internas', async () => {
    const { funcao, gerados } = montar(GERENTE_DA_FAZENDA);
    assert.equal((await chamarFuncao(funcao, PEDIDO)).status, 200);
    assert.equal(primeiro(gerados).indiceDeExecucao, null);
    assert.deepEqual(primeiro(gerados).visoesInternas, []);
  });

  await t.step('sem vínculo, ou sem acesso ao PBC no banco: 403 e nada é gerado', async () => {
    const semVinculo = montar(CONSULTOR_SEM_VINCULO);
    assert.equal((await chamarFuncao(semVinculo.funcao, PEDIDO)).status, 403);
    assert.deepEqual(semVinculo.gerados, []);
    const semAcesso = montar(CONSULTOR_DA_FAZENDA, 'sem_acesso');
    assert.equal((await chamarFuncao(semAcesso.funcao, PEDIDO)).status, 403);
    assert.deepEqual(semAcesso.gerados, []);
  });

  await t.step('visão desconhecida é 400 e sem sessão é 401', async () => {
    const { funcao } = montar(CONSULTOR_DA_FAZENDA);
    assert.equal((await chamarFuncao(funcao, { ...PEDIDO, visao: 'diretoria' })).status, 400);
    assert.equal((await chamarFuncao(funcao, PEDIDO, '')).status, 401);
  });
});

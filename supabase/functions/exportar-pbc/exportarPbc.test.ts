import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoPbcEmPdf, type PedidoDoPbcEmPdf } from '@central/contratos';
import { sucesso } from '@central/dominio';
import type { ConteudoDoPbcEmPdf, NotaDoPbcLida, ServidorDoPbcEmPdf } from '../_compartilhado/pbc.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { CONSULTOR_SEM_VINCULO } from '../_compartilhado/testes/cadastroEmMemoria.ts';
import { definirExportarPbc } from './exportarPbc.ts';

const NOTAS: ReadonlyArray<NotaDoPbcLida> = [
  { texto: 'Nota pública.', autor: 'Consultora', criadaEm: '2026-12-01T10:00:00Z', visibilidade: 'publica' },
  { texto: 'Nota privada.', autor: 'Consultora', criadaEm: '2026-12-02T10:00:00Z', visibilidade: 'privada' },
];

const PEDIDO: PedidoDoPbcEmPdf = {
  fazendaId: FAZENDA_DA_CARTEIRA,
  visao: 'equipe',
  pbc: {
    periodo: '10/09/2026 – 10/12/2026',
    indiceDeExecucao: { valor: 78, palavra: 'Atenção', composicao: 'cocho 90%' },
    antesEDepois: { linhaDeBase: 'sem linha de base registrada', itens: [] },
    blocos: [
      {
        titulo: '3 · Nutrição e insumos',
        numeros: [
          { rotulo: 'Custo real', valor: 'R$ 12.000', unidade: null, detalhe: null, emReais: 'sim' },
          { rotulo: 'Consumo', valor: '182', unidade: 'g/cab/dia', detalhe: null, emReais: 'nao' },
        ],
      },
    ],
  },
};

function montar(perfil: PerfilDeTeste) {
  const gerados: ConteudoDoPbcEmPdf[] = [];
  const tokens: string[] = [];
  const servidor: ServidorDoPbcEmPdf = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    lerCabecalho: (_fazendaId, token) => {
      tokens.push(token);
      return Promise.resolve(
        sucesso({ fazenda: 'Fazenda Serra Dourada', cliente: 'Cliente', consultora: 'Consultora', alertasCriticos: 2 }),
      );
    },
    lerNotas: () => Promise.resolve(sucesso(NOTAS)),
    gerarPdf: (conteudo) => {
      gerados.push(conteudo);
      return Promise.resolve(new TextEncoder().encode('PDF do PBC'));
    },
    agora: () => new Date('2026-12-10T12:00:00Z'),
  };
  return { funcao: definirExportarPbc(servidor), gerados, tokens };
}

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoPbcEmPdf);

Deno.test('D-160 · D-162 · exportar-pbc gera o PDF do PBC no servidor', async (t) => {
  await t.step(
    'a consultora recebe o PDF em base64 com o nome da fazenda e o dia, lendo com a sessão dela',
    async () => {
      const { funcao, gerados, tokens } = montar(CONSULTOR_DA_FAZENDA);
      const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
      assert.equal(status, 200);
      assert.deepEqual(corpo, {
        ok: true,
        dados: { nome: 'pbc-fazenda-serra-dourada-2026-12-10.pdf', pdfEmBase64: btoa('PDF do PBC') },
      });
      assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
      assert.equal(tokens.length, 1);
      const conteudo = gerados[0];
      assert.ok(conteudo !== undefined);
      assert.deepEqual(conteudo.indiceDeExecucao, PEDIDO.pbc.indiceDeExecucao);
      assert.deepEqual(
        conteudo.notas.map((nota) => nota.visibilidade),
        ['publica', 'privada'],
      );
      assert.deepEqual(conteudo.visoesInternas, [{ rotulo: 'Alertas internos abertos', valor: '2 críticos' }]);
    },
  );

  await t.step(
    'D-162 · na visão do cliente o PDF sai sem índice, sem visões internas, sem nota privada e sem R$',
    async () => {
      const { funcao, gerados } = montar(CONSULTOR_DA_FAZENDA);
      const { status } = await chamarFuncao(funcao, { ...PEDIDO, visao: 'cliente' });
      assert.equal(status, 200);
      const conteudo = gerados[0];
      assert.ok(conteudo !== undefined);
      assert.equal(conteudo.indiceDeExecucao, null);
      assert.deepEqual(conteudo.visoesInternas, []);
      assert.deepEqual(
        conteudo.notas.map((nota) => nota.texto),
        ['Nota pública.'],
      );
      assert.deepEqual(
        conteudo.blocos[0]?.numeros.map((numero) => numero.rotulo),
        ['Consumo'],
      );
    },
  );

  await t.step(
    'D-162 · quem é da fazenda pede a visão da equipe e mesmo assim recebe sem as visões internas',
    async () => {
      const { funcao, gerados } = montar(GERENTE_DA_FAZENDA);
      const { status } = await chamarFuncao(funcao, PEDIDO);
      assert.equal(status, 200);
      const conteudo = gerados[0];
      assert.ok(conteudo !== undefined);
      assert.equal(conteudo.indiceDeExecucao, null);
      assert.deepEqual(conteudo.visoesInternas, []);
      assert.deepEqual(
        conteudo.notas.map((nota) => nota.visibilidade),
        ['publica'],
      );
    },
  );

  await t.step('sem vínculo com a fazenda: 403 e nada é gerado', async () => {
    const { funcao, gerados } = montar(CONSULTOR_SEM_VINCULO);
    const { status } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 403);
    assert.deepEqual(gerados, []);
  });

  await t.step('visão desconhecida é 400 e sem sessão é 401', async () => {
    const { funcao } = montar(CONSULTOR_DA_FAZENDA);
    assert.equal((await chamarFuncao(funcao, { ...PEDIDO, visao: 'diretoria' })).status, 400);
    assert.equal((await chamarFuncao(funcao, PEDIDO, '')).status, 401);
  });
});

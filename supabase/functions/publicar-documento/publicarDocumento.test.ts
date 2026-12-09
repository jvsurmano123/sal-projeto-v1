import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoDocumentoPublicado } from '@central/contratos';
import { versaoVigente } from '@central/dominio';
import { ligarCasosDeUsoDosDocumentosDoNucleo } from '../_compartilhado/documentosDoNucleo.ts';
import { ConflitoDeVersaoNoBanco } from '../_compartilhado/errosDaGravacao.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import {
  ANO,
  chamarFuncao,
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  DONO_DA_FAZENDA,
  FAZENDA,
  GERENTE_DA_FAZENDA,
  HOJE_NA_FAZENDA,
  MINERAL,
  montarServidorDosDocumentosEmMemoria,
  RECOMENDACAO_DA_LOTACAO,
  RECOMENDACAO_DO_PLANEJAMENTO,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { LOTES_DA_FAZENDA_EXEMPLO } from '@central/aplicacao/testes/fazendaExemplo.ts';
import { definirSalvarRascunho } from '../salvar-rascunho/salvarRascunho.ts';
import { definirPublicarDocumento } from './publicarDocumento.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoDocumentoPublicado);

const LOTACAO = {
  tipo: 'carga_suporte',
  fazendaId: FAZENDA,
  revisao: 0,
  epoca: 'seca',
  recomendacao: RECOMENDACAO_DA_LOTACAO,
};
const PUBLICAR_LOTACAO = { tipo: 'carga_suporte', fazendaId: FAZENDA, versaoEsperada: null };
const PLANEJAMENTO = {
  tipo: 'planejamento_alimentar',
  fazendaId: FAZENDA,
  ano: ANO,
  revisao: 0,
  premissas: [],
  recomendacao: RECOMENDACAO_DO_PLANEJAMENTO,
};
const PUBLICAR_PLANEJAMENTO = { tipo: 'planejamento_alimentar', fazendaId: FAZENDA, ano: ANO, versaoEsperada: null };
const PAN = { tipo: 'pan', fazendaId: FAZENDA, ano: ANO };
const PUBLICAR_PAN = { ...PAN, versaoEsperada: null };
const MESES = Array.from({ length: 12 }, (_, indice) => indice + 1);
const PAN_PREENCHIDO = [
  { ...PAN, alteracao: { acao: 'criar' } },
  ...MESES.map((mes) => ({
    ...PAN,
    alteracao: {
      acao: 'editar_celula',
      revisao: mes,
      categoria: 'garrote',
      mes,
      celula: { tipo: 'suplemento', suplementoId: MINERAL },
    },
  })),
  ...MESES.map((mes) => ({
    ...PAN,
    alteracao: {
      acao: 'editar_celula',
      revisao: 12 + mes,
      categoria: 'boi_terminacao',
      mes,
      celula: { tipo: 'sem_suplementacao' },
    },
  })),
];

async function comRascunho(corpos: ReadonlyArray<unknown> = [LOTACAO]) {
  const cenario = montarServidorDosDocumentosEmMemoria(CONSULTOR_RESPONSAVEL);
  const salvar = definirSalvarRascunho(cenario.servidor);
  for (const corpo of corpos) {
    const { status } = await chamarFuncao(salvar, corpo);
    assert.equal(status, 200);
  }
  return { ...cenario, salvar, publicar: definirPublicarDocumento(cenario.servidor) };
}

Deno.test('D-724 · D-722 · ENG-103 · publicar-documento publica a lotação recalculada no servidor', async (t) => {
  await t.step('consultor responsável publica: 200 com a versão 1 vigente no dia da fazenda', async () => {
    const { publicar, lotacoes, autores, recalculados } = await comRascunho();

    const { status, corpo, linhas } = await chamarFuncao(publicar, PUBLICAR_LOTACAO);

    assert.equal(status, 200);
    assert.deepEqual(recalculados, [FAZENDA]);
    assert.deepEqual(corpo, { ok: true, dados: { tipo: 'carga_suporte', versao: 1, vigenteDesde: HOJE_NA_FAZENDA } });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(lotacoes.guardados.at(-1)?.documento.rascunho, null);
    assert.equal(autores.at(-1), USUARIO_DE_TESTE.id);
    assert.equal(
      linhas.some(({ fazenda_id, mensagem }) => fazenda_id === FAZENDA && mensagem.includes('publicado na versão 1')),
      true,
    );
  });

  await t.step('D-722 · a versão publicada traz as versões de padrão e a regra usadas no cálculo', async () => {
    const { publicar, lotacoes } = await comRascunho();

    await chamarFuncao(publicar, PUBLICAR_LOTACAO);

    const publicado = lotacoes.guardados.at(-1)?.documento;
    assert.deepEqual(publicado && versaoVigente(publicado)?.versoesUsadas, {
      padroes: [
        { tipo: 'forrageiras', numero: 4 },
        { tipo: 'parametros_manejo', numero: 2 },
        { tipo: 'categorias', numero: 1 },
      ],
      regra: 1,
    });
  });

  await t.step(
    'D-722 · o servidor recalcula ao publicar: vale o rebanho de hoje, não o número do rascunho',
    async () => {
      const { publicar, lotacoes, trocarLotes } = await comRascunho();
      trocarLotes(LOTES_DA_FAZENDA_EXEMPLO.filter(({ loteId }) => loteId !== 'lote-bois'));

      await chamarFuncao(publicar, PUBLICAR_LOTACAO);

      const publicado = lotacoes.guardados.at(-1)?.documento;
      const fazenda = publicado && versaoVigente(publicado)?.conteudo.lotacao.fazenda;
      assert.equal(fazenda?.ok && fazenda.valor.cabecas, 360);
    },
  );

  await t.step('D-722 · resultado enviado pelo navegador é recusado (400) e nada é publicado', async () => {
    const { publicar, lotacoes } = await comRascunho();
    const gravados = lotacoes.guardados.length;

    const { status } = await chamarFuncao(publicar, { ...PUBLICAR_LOTACAO, resultado: { cabecas: 1 } });

    assert.equal(status, 400);
    assert.equal(lotacoes.guardados.length, gravados);
  });

  await t.step('D-724 · versão esperada desatualizada: 409 e nada é sobrescrito', async () => {
    const { publicar, salvar, lotacoes } = await comRascunho();
    await chamarFuncao(publicar, PUBLICAR_LOTACAO);
    await chamarFuncao(salvar, { ...LOTACAO, revisao: 2, recomendacao: { geral: 'Vender 30 bois.', porPasto: [] } });
    const gravados = lotacoes.guardados.length;

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_LOTACAO);

    assert.equal(status, 409);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'versao_desatualizada', campo: 'versaoEsperada' }] });
    assert.equal(lotacoes.guardados.length, gravados);
  });

  await t.step(
    'ENG-090 · repetir a publicação já concluída pela mesma pessoa devolve a mesma versão, sem gravar',
    async () => {
      const { publicar, lotacoes } = await comRascunho();
      const primeira = await chamarFuncao(publicar, PUBLICAR_LOTACAO);
      const gravados = lotacoes.guardados.length;

      const repetida = await chamarFuncao(publicar, PUBLICAR_LOTACAO);

      assert.equal(repetida.status, 200);
      assert.deepEqual(repetida.corpo, primeira.corpo);
      assert.equal(lotacoes.guardados.length, gravados);
    },
  );

  await t.step('D-724 · versão esperada de duas versões atrás continua sendo conflito (409)', async () => {
    const { publicar, salvar } = await comRascunho();
    await chamarFuncao(publicar, PUBLICAR_LOTACAO);
    await chamarFuncao(salvar, { ...LOTACAO, revisao: 2, recomendacao: { geral: 'Vender 30 bois.', porPasto: [] } });
    await chamarFuncao(publicar, { ...PUBLICAR_LOTACAO, versaoEsperada: 1 });

    const { status } = await chamarFuncao(publicar, PUBLICAR_LOTACAO);

    assert.equal(status, 409);
  });

  await t.step('D-724 · com a versão esperada certa, publica a versão 2 e a 1 não muda', async () => {
    const { publicar, salvar, lotacoes } = await comRascunho();
    await chamarFuncao(publicar, PUBLICAR_LOTACAO);
    const versao1 = lotacoes.guardados.at(-1)?.documento.versoes[0];
    await chamarFuncao(salvar, { ...LOTACAO, revisao: 2, recomendacao: { geral: 'Vender 30 bois.', porPasto: [] } });

    const { status, corpo } = await chamarFuncao(publicar, { ...PUBLICAR_LOTACAO, versaoEsperada: 1 });

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { tipo: 'carga_suporte', versao: 2, vigenteDesde: HOJE_NA_FAZENDA } });
    assert.deepEqual(lotacoes.guardados.at(-1)?.documento.versoes[0], versao1);
  });

  await t.step('D-724 · versão publicada por outra pessoa durante a gravação: 409 versao_desatualizada', async () => {
    const cenario = await comRascunho();
    const servidor = {
      ...cenario.servidor,
      casosDeUsoDoAutor: () =>
        ligarCasosDeUsoDosDocumentosDoNucleo({
          ...cenario.dependencias,
          lotacoes: { buscar: cenario.lotacoes.buscar, guardar: () => Promise.reject(new ConflitoDeVersaoNoBanco()) },
        }),
    };

    const { status, corpo } = await chamarFuncao(definirPublicarDocumento(servidor), PUBLICAR_LOTACAO);

    assert.equal(status, 409);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'versao_desatualizada', campo: 'versaoEsperada' }] });
  });

  await t.step('D-099 · recomendação geral em branco: 422 conteudo_invalido e nada publicado', async () => {
    const { publicar, lotacoes } = await comRascunho([{ ...LOTACAO, recomendacao: { geral: '  ', porPasto: [] } }]);
    const gravados = lotacoes.guardados.length;

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_LOTACAO);

    assert.equal(status, 422);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'conteudo_invalido', detalhe: 'recomendacao_geral_vazia' }],
    });
    assert.equal(lotacoes.guardados.length, gravados);
  });

  await t.step('ENG-090 · sem rascunho não há o que publicar: 422 sem_rascunho', async () => {
    const { publicar } = await comRascunho([]);

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_LOTACAO);

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_rascunho' }] });
  });
});

Deno.test('D-714 · só o consultor responsável publica os documentos do núcleo', async (t) => {
  for (const [nome, perfil, codigo] of [
    ['consultor secundário', CONSULTOR_SECUNDARIO, 'acao_fora_do_perfil'],
    ['gerente da fazenda', GERENTE_DA_FAZENDA, 'acao_fora_do_perfil'],
    ['dono da fazenda', DONO_DA_FAZENDA, 'acao_fora_do_perfil'],
    ['consultor de outra fazenda', CONSULTOR_DE_OUTRA_FAZENDA, 'sem_vinculo_com_a_fazenda'],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    for (const corpo of [PUBLICAR_LOTACAO, PUBLICAR_PLANEJAMENTO, PUBLICAR_PAN]) {
      await t.step(`${nome} não publica ${corpo.tipo}: 403 ${codigo} e nada é publicado`, async () => {
        const cenario = await comRascunho([LOTACAO, PLANEJAMENTO, { ...PAN, alteracao: { acao: 'criar' } }]);
        cenario.trocarPerfil(perfil);
        const gravados = [cenario.lotacoes.guardados.length, cenario.planejamentos.guardados.length];

        const resposta = await chamarFuncao(cenario.publicar, corpo);

        assert.equal(resposta.status, 403);
        assert.deepEqual(resposta.corpo, { ok: false, erros: [{ codigo }] });
        assert.deepEqual([cenario.lotacoes.guardados.length, cenario.planejamentos.guardados.length], gravados);
        const pan = await cenario.pans.ler(FAZENDA, ANO);
        assert.deepEqual(pan.ok && pan.valor?.versoes, []);
      });
    }
  }

  await t.step('sem sessão: 401 e nada publicado', async () => {
    const { publicar, lotacoes } = await comRascunho();
    const gravados = lotacoes.guardados.length;

    const { status } = await chamarFuncao(publicar, PUBLICAR_LOTACAO, '');

    assert.equal(status, 401);
    assert.equal(lotacoes.guardados.length, gravados);
  });
});

Deno.test('D-349 · D-722 · publicar-documento publica o planejamento forrageiro recalculado', async (t) => {
  await t.step('publica a versão 1 do ano com o balanço por época calculado no servidor', async () => {
    const { publicar, planejamentos, trocarLotes } = await comRascunho([PLANEJAMENTO]);
    trocarLotes([]);

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_PLANEJAMENTO);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { tipo: 'planejamento_alimentar', versao: 1, vigenteDesde: HOJE_NA_FAZENDA },
    });
    const publicado = planejamentos.guardados.at(-1)?.documento;
    assert.equal(publicado && versaoVigente(publicado)?.conteudo.planejamento.balanco.aguas.demandaEmKgMs, 0);
  });

  await t.step('D-106 · sem a recomendação do consultor: 422 e nada publicado', async () => {
    const { publicar } = await comRascunho([{ ...PLANEJAMENTO, recomendacao: ' ' }]);

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_PLANEJAMENTO);

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'conteudo_invalido', detalhe: 'recomendacao_vazia' }] });
  });

  await t.step('D-724 · versão esperada de um planejamento que ainda não foi publicado: 409', async () => {
    const { publicar } = await comRascunho([PLANEJAMENTO]);

    const { status } = await chamarFuncao(publicar, { ...PUBLICAR_PLANEJAMENTO, versaoEsperada: 1 });

    assert.equal(status, 409);
  });
});

Deno.test('D-303 · R-08 · publicar-documento publica o PAN com o custo congelado no servidor', async (t) => {
  await t.step('publica a versão 1 com o R$/kg da fórmula vigente e as versões de categoria usadas', async () => {
    const { publicar, pans } = await comRascunho(PAN_PREENCHIDO);

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_PAN);

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { tipo: 'pan', versao: 1, vigenteDesde: HOJE_NA_FAZENDA } });
    const lido = await pans.ler(FAZENDA, ANO);
    const vigente = lido.ok && lido.valor ? versaoVigente(lido.valor) : undefined;
    assert.ok(vigente);
    assert.deepEqual(vigente.conteudo.suplementos, [{ suplemento: MINERAL, pesoDoSaco: 25, custoPorKg: 2.8 }]);
    assert.deepEqual(vigente.versoesUsadas.padroes, [{ tipo: 'categorias', numero: 1 }]);
  });

  await t.step('R-09 · PAN com célula vazia não publica: 422 conteudo_invalido', async () => {
    const { publicar, pans } = await comRascunho(PAN_PREENCHIDO.slice(0, -1));

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_PAN);

    assert.equal(status, 422);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'conteudo_invalido', detalhe: 'celulas_vazias_com_cabecas' }],
    });
    const lido = await pans.ler(FAZENDA, ANO);
    assert.deepEqual(lido.ok && lido.valor?.versoes, []);
  });

  await t.step('PAN que não existe: 422 pan_nao_encontrado', async () => {
    const { publicar } = await comRascunho([]);

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_PAN);

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'pan_nao_encontrado' }] });
  });
});

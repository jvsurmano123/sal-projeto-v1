import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoRascunhoSalvo } from '@central/contratos';
import {
  ANO,
  chamarFuncao,
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  DONO_DA_FAZENDA,
  FAZENDA,
  FAZENDA_QUE_NAO_EXISTE,
  GERENTE_DA_FAZENDA,
  MINERAL,
  montarServidorDosDocumentosEmMemoria,
  RECOMENDACAO_DA_LOTACAO,
  RECOMENDACAO_DO_PLANEJAMENTO,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirSalvarRascunho } from './salvarRascunho.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoRascunhoSalvo);

const LOTACAO = {
  tipo: 'carga_suporte',
  fazendaId: FAZENDA,
  revisao: 0,
  epoca: 'seca',
  recomendacao: RECOMENDACAO_DA_LOTACAO,
};
const PLANEJAMENTO = {
  tipo: 'planejamento_alimentar',
  fazendaId: FAZENDA,
  ano: ANO,
  revisao: 0,
  premissas: [],
  recomendacao: RECOMENDACAO_DO_PLANEJAMENTO,
};
const CRIAR_PAN = { tipo: 'pan', fazendaId: FAZENDA, ano: ANO, alteracao: { acao: 'criar' } };

function montar(perfil: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const cenario = montarServidorDosDocumentosEmMemoria(perfil);
  return { ...cenario, salvar: definirSalvarRascunho(cenario.servidor) };
}

Deno.test('D-724 · ENG-103 · salvar-rascunho guarda o rascunho dos documentos do núcleo', async (t) => {
  await t.step('D-099 · consultor responsável salva a recomendação da lotação: 200, sem versão vigente', async () => {
    const { salvar, lotacoes, autores } = montar();

    const { status, corpo, linhas } = await chamarFuncao(salvar, LOTACAO);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { tipo: 'carga_suporte', versaoVigente: null, baseadoNa: null, revisao: 1 },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    const rascunho = lotacoes.guardados.at(-1)?.documento.rascunho;
    assert.ok(rascunho);
    assert.deepEqual(rascunho.conteudo.recomendacao, RECOMENDACAO_DA_LOTACAO);
    assert.equal(rascunho.conteudo.lotacao.referencia.epoca, 'seca');
    assert.deepEqual(autores, [USUARIO_DE_TESTE.id]);
    assert.equal(
      linhas.some((linha) => linha.fazenda_id === FAZENDA && linha.nivel === 'info'),
      true,
    );
  });

  await t.step('D-722 · a lotação do rascunho é calculada no servidor pelo domínio', async () => {
    const { salvar, lotacoes } = montar();

    await chamarFuncao(salvar, LOTACAO);

    const fazenda = lotacoes.guardados.at(-1)?.documento.rascunho?.conteudo.lotacao.fazenda;
    assert.equal(fazenda?.ok && fazenda.valor.cabecas, 447);
  });

  await t.step('D-722 · número calculado vindo do navegador é recusado (400) e nada é salvo', async () => {
    const { salvar, lotacoes } = montar();

    const { status, corpo } = await chamarFuncao(salvar, { ...LOTACAO, lotacao: { fazenda: { cabecas: 10 } } });

    assert.equal(status, 400);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'entrada_invalida', detalhe: 'unrecognized_keys' }] });
    assert.deepEqual(lotacoes.guardados, []);
  });

  await t.step('D-349 · o planejamento forrageiro do ano é salvo com as premissas sugeridas', async () => {
    const { salvar, planejamentos } = montar();

    const { status } = await chamarFuncao(salvar, PLANEJAMENTO);

    assert.equal(status, 200);
    const guardado = planejamentos.guardados.at(-1);
    assert.ok(guardado?.documento.rascunho);
    assert.equal(guardado.ano, ANO);
    assert.equal(guardado.documento.rascunho.conteudo.recomendacao, RECOMENDACAO_DO_PLANEJAMENTO);
    assert.equal(guardado.documento.rascunho.conteudo.planejamento.premissas.length > 0, true);
  });

  await t.step('D-300 · o PAN é criado em branco e cada célula é editada no rascunho', async () => {
    const { salvar, pans } = montar();

    const criado = await chamarFuncao(salvar, CRIAR_PAN);
    const celula = await chamarFuncao(salvar, {
      ...CRIAR_PAN,
      alteracao: {
        acao: 'editar_celula',
        revisao: 1,
        categoria: 'garrote',
        mes: 1,
        celula: { tipo: 'suplemento', suplementoId: MINERAL },
      },
    });
    const cabecas = await chamarFuncao(salvar, {
      ...CRIAR_PAN,
      alteracao: { acao: 'editar_cabecas', revisao: 2, categoria: 'garrote', mes: 1, cabecas: 200 },
    });

    assert.deepEqual([criado.status, celula.status, cabecas.status], [200, 200, 200]);
    assert.deepEqual(cabecas.corpo, {
      ok: true,
      dados: { tipo: 'pan', versaoVigente: null, baseadoNa: null, revisao: 3 },
    });
    const lido = await pans.ler(FAZENDA, ANO);
    const janeiro = lido.ok
      ? lido.valor?.rascunho?.conteudo.celulas.find(({ categoria, mes }) => categoria === 'garrote' && mes === 1)
      : undefined;
    assert.ok(janeiro);
    assert.deepEqual(janeiro.celula, { tipo: 'suplemento', suplemento: MINERAL, consumo: 100 });
    assert.equal(janeiro.cabecas, 200);
  });

  await t.step(
    'D-724 · duas edições do PAN sobre a mesma revisão: a segunda recebe 409 e a primeira fica',
    async () => {
      const { salvar, pans } = montar();
      await chamarFuncao(salvar, CRIAR_PAN);
      const editar = (mes: number) =>
        chamarFuncao(salvar, {
          ...CRIAR_PAN,
          alteracao: {
            acao: 'editar_celula',
            revisao: 1,
            categoria: 'garrote',
            mes,
            celula: { tipo: 'sem_suplementacao' },
          },
        });

      const [outubro, novembro] = await Promise.all([editar(10), editar(11)]);

      assert.deepEqual([outubro.status, novembro.status], [200, 409]);
      assert.deepEqual(novembro.corpo, { ok: false, erros: [{ codigo: 'rascunho_desatualizado' }] });
      const lido = await pans.ler(FAZENDA, ANO);
      const celula = (mes: number) =>
        lido.ok
          ? lido.valor?.rascunho?.conteudo.celulas.find(
              (guardada) => guardada.categoria === 'garrote' && guardada.mes === mes,
            )?.celula
          : undefined;
      assert.deepEqual([celula(10), celula(11)], [{ tipo: 'sem_suplementacao' }, { tipo: 'vazia' }]);
    },
  );

  for (const corpo of [LOTACAO, PLANEJAMENTO]) {
    await t.step(`D-724 · duas gravações de ${corpo.tipo} sobre a mesma revisão: a segunda recebe 409`, async () => {
      const { salvar, lotacoes, planejamentos } = montar();

      const [primeira, segunda] = await Promise.all([chamarFuncao(salvar, corpo), chamarFuncao(salvar, corpo)]);

      assert.deepEqual([primeira.status, segunda.status], [200, 409]);
      assert.deepEqual(segunda.corpo, { ok: false, erros: [{ codigo: 'rascunho_desatualizado' }] });
      assert.equal(lotacoes.guardados.length + planejamentos.guardados.length, 1);
    });
  }

  await t.step('D-724 · gravar a lotação sem a revisão lida é recusado no esquema (400)', async () => {
    const { salvar } = montar();
    const semRevisao = Object.fromEntries(Object.entries(LOTACAO).filter(([campo]) => campo !== 'revisao'));

    const { status } = await chamarFuncao(salvar, semRevisao);

    assert.equal(status, 400);
  });

  await t.step('D-724 · edição do PAN sem a revisão lida é recusada no esquema (400)', async () => {
    const { salvar } = montar();
    await chamarFuncao(salvar, CRIAR_PAN);

    const { status } = await chamarFuncao(salvar, {
      ...CRIAR_PAN,
      alteracao: { acao: 'editar_cabecas', categoria: 'garrote', mes: 1, cabecas: 10 },
    });

    assert.equal(status, 400);
  });

  await t.step('PAN com suplemento que a fazenda não tem: 422 e nada muda', async () => {
    const { salvar } = montar();
    await chamarFuncao(salvar, CRIAR_PAN);

    const { status, corpo } = await chamarFuncao(salvar, {
      ...CRIAR_PAN,
      alteracao: {
        acao: 'editar_celula',
        revisao: 1,
        categoria: 'garrote',
        mes: 1,
        celula: { tipo: 'suplemento', suplementoId: '0190f3a2-7c4e-7a10-9b1d-0000000005ff' },
      },
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'suplemento_nao_encontrado' }] });
  });

  await t.step('D-912 · preencher com o uso atual grava o rascunho e devolve a revisão nova', async () => {
    const { salvar } = montar();

    const criado = await chamarFuncao(salvar, CRIAR_PAN);
    const { status, corpo } = await chamarFuncao(salvar, {
      ...CRIAR_PAN,
      alteracao: { acao: 'preencher_com_uso_atual' },
    });

    assert.equal(criado.status, 200);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { tipo: 'pan', versaoVigente: null, baseadoNa: null, revisao: 2 } });
  });

  await t.step('D-714 · o consultor secundário também salva o rascunho', async () => {
    const { salvar } = montar(CONSULTOR_SECUNDARIO);

    const { status } = await chamarFuncao(salvar, LOTACAO);

    assert.equal(status, 200);
  });

  for (const [nome, perfil, codigo] of [
    ['gerente da fazenda', GERENTE_DA_FAZENDA, 'acao_fora_do_perfil'],
    ['dono da fazenda', DONO_DA_FAZENDA, 'acao_fora_do_perfil'],
    ['consultor de outra fazenda', CONSULTOR_DE_OUTRA_FAZENDA, 'sem_vinculo_com_a_fazenda'],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    for (const corpo of [LOTACAO, PLANEJAMENTO, CRIAR_PAN]) {
      await t.step(`D-714 · ${nome} não salva ${corpo.tipo}: 403 ${codigo} e nada é gravado`, async () => {
        const { salvar, lotacoes, planejamentos, pans } = montar(perfil);

        const resposta = await chamarFuncao(salvar, corpo);

        assert.equal(resposta.status, 403);
        assert.deepEqual(resposta.corpo, { ok: false, erros: [{ codigo }] });
        assert.deepEqual([lotacoes.guardados, planejamentos.guardados], [[], []]);
        assert.deepEqual(await pans.ler(FAZENDA, ANO), { ok: true, valor: null });
      });
    }
  }

  await t.step('fazenda que não existe é tratada como sem vínculo: 403', async () => {
    const { salvar } = montar();

    const { status, corpo } = await chamarFuncao(salvar, { ...LOTACAO, fazendaId: FAZENDA_QUE_NAO_EXISTE });

    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
  });

  await t.step('tipo de documento desconhecido: 400 no campo tipo', async () => {
    const { salvar } = montar();

    const { status, corpo } = await chamarFuncao(salvar, { ...LOTACAO, tipo: 'metas' });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'tipo', detalhe: 'invalid_union' }],
    });
  });

  await t.step('sem sessão: 401 e nada salvo', async () => {
    const { salvar, lotacoes } = montar();

    const { status } = await chamarFuncao(salvar, LOTACAO, '');

    assert.equal(status, 401);
    assert.deepEqual(lotacoes.guardados, []);
  });
});

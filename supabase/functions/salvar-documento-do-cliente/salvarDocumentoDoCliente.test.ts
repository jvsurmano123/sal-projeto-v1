import assert from 'node:assert/strict';
import type { AcaoNoDocumentoDoCliente, TipoDoDocumentoDoCliente } from '../_compartilhado/documentoDoCliente.ts';
import { montarServidorDoDocumentoEmMemoria } from '../_compartilhado/testes/documentoDoClienteEmMemoria.ts';
import {
  ADMIN_DA_FAZENDA,
  chamarFuncao,
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA,
  FAZENDA_QUE_NAO_EXISTE,
  LEITURA_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { definirSalvarDocumentoDoCliente } from './salvarDocumentoDoCliente.ts';

const ANO = 2027;
const ENTRADA = { categorias: [], meses: [] };
const TIPOS: ReadonlyArray<TipoDoDocumentoDoCliente> = ['plano_tatico', 'metas', 'tabela_precos', 'projecao_rebanho'];
const ACOES: ReadonlyArray<AcaoNoDocumentoDoCliente> = ['rascunho', 'publicar'];

type Caso = readonly [TipoDoDocumentoDoCliente, AcaoNoDocumentoDoCliente];

const TODOS_OS_CASOS: ReadonlyArray<Caso> = TIPOS.flatMap((tipo) => ACOES.map((acao): Caso => [tipo, acao]));

const CASOS_DO_CONSULTOR_RESPONSAVEL: ReadonlyArray<Caso> = TODOS_OS_CASOS.filter(([tipo]) => tipo !== 'tabela_precos');
const CASOS_DO_CONSULTOR_SECUNDARIO: ReadonlyArray<Caso> = [
  ['plano_tatico', 'rascunho'],
  ['metas', 'rascunho'],
  ['projecao_rebanho', 'rascunho'],
];
const CASOS_DO_ADMIN: ReadonlyArray<Caso> = [
  ['tabela_precos', 'rascunho'],
  ['tabela_precos', 'publicar'],
];
const SEM_CASOS: ReadonlyArray<Caso> = [];

type Cenario = {
  readonly nome: string;
  readonly perfil: PerfilDeTeste;
  readonly permitidos: ReadonlyArray<Caso>;
  readonly codigoDaRecusa: string;
};

const CENARIOS: ReadonlyArray<Cenario> = [
  {
    nome: 'consultor responsável',
    perfil: CONSULTOR_RESPONSAVEL,
    permitidos: CASOS_DO_CONSULTOR_RESPONSAVEL,
    codigoDaRecusa: 'acao_fora_do_perfil',
  },
  {
    nome: 'consultor secundário',
    perfil: CONSULTOR_SECUNDARIO,
    permitidos: CASOS_DO_CONSULTOR_SECUNDARIO,
    codigoDaRecusa: 'acao_fora_do_perfil',
  },
  {
    nome: 'consultora de outra carteira',
    perfil: CONSULTOR_DE_OUTRA_FAZENDA,
    permitidos: SEM_CASOS,
    codigoDaRecusa: 'sem_vinculo_com_a_fazenda',
  },
  {
    nome: 'admin da fazenda',
    perfil: ADMIN_DA_FAZENDA,
    permitidos: CASOS_DO_ADMIN,
    codigoDaRecusa: 'acao_fora_do_perfil',
  },
  {
    nome: 'leitura da fazenda',
    perfil: LEITURA_DA_FAZENDA,
    permitidos: SEM_CASOS,
    codigoDaRecusa: 'acao_fora_do_perfil',
  },
];

function corpo(tipo: TipoDoDocumentoDoCliente, acao: AcaoNoDocumentoDoCliente, revisao?: number) {
  return {
    fazendaId: FAZENDA,
    tipo,
    ano: ANO,
    acao,
    ...(revisao === undefined ? {} : { revisao }),
    entrada: ENTRADA,
  };
}

function ehPermitido(caso: Caso, permitidos: ReadonlyArray<Caso>): boolean {
  return permitidos.some(([tipo, acao]) => tipo === caso[0] && acao === caso[1]);
}

Deno.test('D-724 · salvar-documento-do-cliente guarda os quatro tipos pela porta única', async (t) => {
  await t.step('o consultor responsável grava rascunho e publica os tipos dele', async () => {
    for (const [tipo, acao] of CASOS_DO_CONSULTOR_RESPONSAVEL) {
      const { servidor, gravacoes } = montarServidorDoDocumentoEmMemoria(CONSULTOR_RESPONSAVEL);
      const salvar = definirSalvarDocumentoDoCliente(servidor);

      const { status, corpo: resposta } = await chamarFuncao(salvar, corpo(tipo, acao));

      assert.equal(status, 200);
      assert.deepEqual(resposta, { ok: true, dados: { versao: 1, publicada: acao === 'publicar' } });
      assert.deepEqual(gravacoes, [{ fazendaId: FAZENDA, tipo, ano: ANO, acao, entrada: ENTRADA }]);
    }
  });

  await t.step('a revisão esperada é opcional e chega ao adaptador', async () => {
    const comRevisao = montarServidorDoDocumentoEmMemoria(CONSULTOR_RESPONSAVEL);
    const semRevisao = montarServidorDoDocumentoEmMemoria(CONSULTOR_RESPONSAVEL);

    const salvo = await chamarFuncao(
      definirSalvarDocumentoDoCliente(comRevisao.servidor),
      corpo('projecao_rebanho', 'rascunho', 4),
    );
    const livre = await chamarFuncao(
      definirSalvarDocumentoDoCliente(semRevisao.servidor),
      corpo('projecao_rebanho', 'rascunho'),
    );

    assert.deepEqual([salvo.status, livre.status], [200, 200]);
    assert.equal(comRevisao.gravacoes[0]?.revisao, 4);
    assert.equal(semRevisao.gravacoes[0]?.revisao, undefined);
  });

  await t.step('a projeção exige o ano', async () => {
    const { servidor, gravacoes } = montarServidorDoDocumentoEmMemoria(CONSULTOR_RESPONSAVEL);

    const { status, corpo: resposta } = await chamarFuncao(definirSalvarDocumentoDoCliente(servidor), {
      ...corpo('projecao_rebanho', 'rascunho'),
      ano: null,
    });

    assert.equal(status, 400);
    assert.deepEqual(resposta, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'ano', detalhe: 'custom' }],
    });
    assert.deepEqual(gravacoes, []);
  });

  await t.step('fazenda que não existe é tratada como sem vínculo: 403', async () => {
    const { servidor, gravacoes } = montarServidorDoDocumentoEmMemoria(CONSULTOR_RESPONSAVEL);

    const { status, corpo: resposta } = await chamarFuncao(definirSalvarDocumentoDoCliente(servidor), {
      ...corpo('plano_tatico', 'rascunho'),
      fazendaId: FAZENDA_QUE_NAO_EXISTE,
    });

    assert.equal(status, 403);
    assert.deepEqual(resposta, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
    assert.deepEqual(gravacoes, []);
  });
});

for (const cenario of CENARIOS) {
  Deno.test(`D-714 · matriz tipo × perfil: ${cenario.nome}`, async (t) => {
    for (const caso of TODOS_OS_CASOS) {
      await t.step(`${caso[0]} · ${caso[1]}`, async () => {
        const { servidor, gravacoes } = montarServidorDoDocumentoEmMemoria(cenario.perfil);
        const salvar = definirSalvarDocumentoDoCliente(servidor);

        const resposta = await chamarFuncao(salvar, corpo(caso[0], caso[1]));

        if (ehPermitido(caso, cenario.permitidos)) {
          assert.equal(resposta.status, 200);
          assert.equal(gravacoes.length, 1);
          assert.equal(gravacoes[0]?.tipo, caso[0]);
          return;
        }
        assert.equal(resposta.status, 403);
        assert.deepEqual(resposta.corpo, { ok: false, erros: [{ codigo: cenario.codigoDaRecusa }] });
        assert.deepEqual(gravacoes, []);
      });
    }
  });
}

Deno.test('D-724 · sem sessão, nenhum tipo é gravado: 401', async (t) => {
  for (const [tipo, acao] of TODOS_OS_CASOS) {
    await t.step(`${tipo} · ${acao}`, async () => {
      const { servidor, gravacoes } = montarServidorDoDocumentoEmMemoria(CONSULTOR_RESPONSAVEL);

      const { status } = await chamarFuncao(definirSalvarDocumentoDoCliente(servidor), corpo(tipo, acao), '');

      assert.equal(status, 401);
      assert.deepEqual(gravacoes, []);
    });
  }
});

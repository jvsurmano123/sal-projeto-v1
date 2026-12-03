import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoDocumentoPublicado } from '@central/contratos';
import { versaoVigente } from '@central/dominio';
import {
  ANO,
  chamarFuncao,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA,
  GERENTE_DA_FAZENDA,
  HOJE_NA_FAZENDA,
  montarServidorDosDocumentosEmMemoria,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import {
  CALCARIO,
  CATEGORIA_VACA,
  PASTO_DA_AROEIRA,
  VACINA_AFTOSA,
  VERSAO_DAS_CATEGORIAS,
} from '../_compartilhado/testes/planosDosDocumentosEmMemoria.ts';
import { definirSalvarRascunho } from '../salvar-rascunho/salvarRascunho.ts';
import { definirPublicarDocumento } from './publicarDocumento.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoDocumentoPublicado);

const CALENDARIO = {
  tipo: 'calendario_sanitario',
  fazendaId: FAZENDA,
  ano: ANO,
  revisao: 0,
  itens: [
    { categoriaId: CATEGORIA_VACA, mes: 5, produtoId: VACINA_AFTOSA, dose: 2, unidadeDose: 'ml', obrigatorio: true },
  ],
};
const TRATOS = {
  tipo: 'tratos',
  fazendaId: FAZENDA,
  ano: ANO,
  revisao: 0,
  operacoes: [
    {
      id: '0190f3a2-7c4e-7a10-9b1d-0000000006e1',
      nome: 'Calagem das águas',
      insumoId: CALCARIO,
      doseKgHa: 2000,
      mes: 9,
      pastos: [{ pastoId: PASTO_DA_AROEIRA, areaHa: 40 }],
    },
  ],
};
const PUBLICAR_CALENDARIO = { tipo: 'calendario_sanitario', fazendaId: FAZENDA, ano: ANO, versaoEsperada: null };
const PUBLICAR_TRATOS = { tipo: 'tratos', fazendaId: FAZENDA, ano: ANO, versaoEsperada: null };

async function comRascunho(perfilQuePublica: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const cenario = montarServidorDosDocumentosEmMemoria(CONSULTOR_RESPONSAVEL);
  const salvar = definirSalvarRascunho(cenario.servidor);
  for (const corpo of [CALENDARIO, TRATOS]) {
    assert.equal((await chamarFuncao(salvar, corpo)).status, 200);
  }
  cenario.trocarPerfil(perfilQuePublica);
  return { ...cenario, publicar: definirPublicarDocumento(cenario.servidor) };
}

Deno.test('D-353 · D-327 · D-722 · D-724 · ENG-103 · publicar-documento do calendário e dos tratos', async (t) => {
  await t.step('D-353 · publica o calendário v1 no dia da fazenda com a versão das categorias', async () => {
    const { publicar, calendarios } = await comRascunho();

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_CALENDARIO);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { tipo: 'calendario_sanitario', versao: 1, vigenteDesde: HOJE_NA_FAZENDA },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    const guardado = await calendarios.buscar(FAZENDA, ANO);
    assert.equal(guardado?.rascunho, null);
    assert.deepEqual(versaoVigente(guardado)?.versoesUsadas.padroes, [
      { tipo: 'categorias', numero: VERSAO_DAS_CATEGORIAS },
    ]);
  });

  await t.step('D-327 · publica o plano de tratos v1', async () => {
    const { publicar, planosDeTratos } = await comRascunho();

    const { status, corpo } = await chamarFuncao(publicar, PUBLICAR_TRATOS);

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { tipo: 'tratos', versao: 1, vigenteDesde: HOJE_NA_FAZENDA } });
    const guardado = await planosDeTratos.buscar(FAZENDA, ANO);
    assert.equal(guardado && versaoVigente(guardado)?.numero, 1);
  });

  for (const pedido of [PUBLICAR_CALENDARIO, PUBLICAR_TRATOS]) {
    await t.step(`ENG-090 · repetir a publicação de ${pedido.tipo} devolve a mesma versão`, async () => {
      const { publicar } = await comRascunho();

      const primeira = await chamarFuncao(publicar, pedido);
      const segunda = await chamarFuncao(publicar, pedido);

      assert.deepEqual([primeira.status, segunda.status], [200, 200]);
      assert.deepEqual(segunda.corpo, primeira.corpo);
    });

    await t.step(`D-724 · versão esperada diferente da vigente em ${pedido.tipo}: 409`, async () => {
      const { publicar } = await comRascunho();

      const { status, corpo } = await chamarFuncao(publicar, { ...pedido, versaoEsperada: 3 });

      assert.equal(status, 409);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'versao_desatualizada', campo: 'versaoEsperada' }] });
    });

    for (const perfil of [CONSULTOR_SECUNDARIO, GERENTE_DA_FAZENDA]) {
      await t.step(`D-339 · só o consultor responsável publica ${pedido.tipo}: 403`, async () => {
        const { publicar } = await comRascunho(perfil);

        const { status, corpo } = await chamarFuncao(publicar, pedido);

        assert.equal(status, 403);
        assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
      });
    }
  }

  await t.step('sem rascunho do ano: 422 sem_rascunho', async () => {
    const { publicar } = await comRascunho();

    const { status, corpo } = await chamarFuncao(publicar, { ...PUBLICAR_TRATOS, ano: ANO + 1 });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_rascunho' }] });
  });

  await t.step('contrato · publicar sem o ano: 400', async () => {
    const { publicar } = await comRascunho();

    const { status } = await chamarFuncao(publicar, { tipo: 'tratos', fazendaId: FAZENDA, versaoEsperada: null });

    assert.equal(status, 400);
  });
});

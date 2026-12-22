import assert from 'node:assert/strict';
import {
  esquemaDaFotoDoRelatorioGuardada,
  esquemaDasFontesDoRelatorio,
  esquemaDeRespostaDaFuncao,
} from '@central/contratos';
import { sucesso } from '@central/dominio';
import { ligarFotosDoRelatorio } from '../_compartilhado/fotosDoRelatorio.ts';
import {
  chamarFuncao,
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import {
  FAZENDA_DO_RELATORIO,
  fontesNoBanco,
  fotoNoBanco,
  fotoNumero,
  jpegDeTeste,
  VISITA_DO_RELATORIO,
} from '../_compartilhado/testes/relatorioMontadoDeTeste.ts';
import { definirGuardarFotoDoRelatorio } from './guardarFotoDoRelatorio.ts';

const FOTO = fotoNumero(1);
const DO_PAINEL = fotoNumero(2);
const DE_OUTRA_VISITA = fotoNumero(3);
const CAMINHO = `${FAZENDA_DO_RELATORIO}/${VISITA_DO_RELATORIO}/${FOTO}.jpg`;
const esquema = esquemaDeRespostaDaFuncao(esquemaDaFotoDoRelatorioGuardada);

function emBase64(bytes: Uint8Array): string {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

function pedido(troca: object = {}) {
  return {
    fazendaId: FAZENDA_DO_RELATORIO,
    visitaId: VISITA_DO_RELATORIO,
    fotoId: FOTO,
    largura: 1200,
    altura: 900,
    jpegBase64: emBase64(jpegDeTeste(1200, 900)),
    ...troca,
  };
}

function montar(perfil = CONSULTOR_RESPONSAVEL) {
  const fotos = [fotoNoBanco(FOTO), fotoNoBanco(DO_PAINEL, null, 'odometro_inicial')];
  const { fontes } = esquemaDasFontesDoRelatorio.parse(fontesNoBanco({ fotos }));
  const guardadas: string[] = [];
  const servidor = ligarFotosDoRelatorio((id) => Promise.resolve({ id, ...perfil }), {
    relatorios: { lerBase: () => Promise.resolve(sucesso({ visita: fontes.visita, fotos: fontes.fotos })) },
    cofre: {
      guardar: (caminho) => {
        const repetida = guardadas.includes(caminho);
        if (!repetida) guardadas.push(caminho);
        return Promise.resolve(sucesso(repetida ? 'ja_guardada' : 'primeira_vez'));
      },
    },
  });
  return { funcao: definirGuardarFotoDoRelatorio(servidor), guardadas };
}

Deno.test('SAA-267 · guardar-foto-do-relatorio', async (t) => {
  await t.step('guarda a foto da visita uma vez só', async () => {
    const { funcao, guardadas } = montar();
    const primeira = await chamarFuncao(funcao, pedido());
    const segunda = await chamarFuncao(funcao, pedido());

    assert.equal(primeira.status, 200);
    assert.equal(esquema.safeParse(primeira.corpo).success, true);
    assert.deepEqual(primeira.corpo, { ok: true, dados: { caminho: CAMINHO, repeticao: 'primeira_vez' } });
    assert.deepEqual(segunda.corpo, { ok: true, dados: { caminho: CAMINHO, repeticao: 'ja_guardada' } });
    assert.deepEqual(guardadas, [CAMINHO]);
  });

  await t.step('a do painel e a de outra visita nunca entram: 422', async () => {
    for (const fotoId of [DO_PAINEL, DE_OUTRA_VISITA]) {
      const { funcao, guardadas } = montar();
      const { status, corpo } = await chamarFuncao(funcao, pedido({ fotoId }));
      assert.equal(status, 422);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'foto_fora_do_relatorio' }] });
      assert.deepEqual(guardadas, []);
    }
  });

  await t.step('o que não é JPEG ou não tem a dimensão declarada: 422', async () => {
    const casos = [
      { troca: { jpegBase64: btoa('nao e foto') }, codigo: 'foto_invalida' },
      { troca: { altura: 800 }, codigo: 'dimensao_nao_confere' },
    ];
    for (const { troca, codigo } of casos) {
      const { status, corpo } = await chamarFuncao(montar().funcao, pedido(troca));
      assert.equal(status, 422);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo }] });
    }
  });

  await t.step('sem sessão: 401; sem vínculo: 403; fora do formato: 400', async () => {
    assert.equal((await chamarFuncao(montar().funcao, pedido(), '')).status, 401);
    assert.equal((await chamarFuncao(montar(CONSULTOR_DE_OUTRA_FAZENDA).funcao, pedido())).status, 403);
    for (const troca of [{ fotoId: 'x' }, { largura: 800, altura: 600 }, { jpegBase64: '***' }, { extra: 1 }]) {
      assert.equal((await chamarFuncao(montar().funcao, pedido(troca))).status, 400);
    }
  });
});

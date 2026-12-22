import assert from 'node:assert/strict';
import { esquemaDaFotoGuardada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { sucesso } from '@central/dominio';
import { usuarioDoCampo } from '@central/dominio/testes';
import { ligarFotosDoCampo } from '../_compartilhado/fotosDoCampo.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGuardarFoto } from './guardarFoto.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const EVENTO = '0190f3a2-7c4e-7a10-9b1d-00000000e001';
const FOTO = '0190f3a2-7c4e-7a10-9b1d-00000000f001';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaFotoGuardada);
const JPEG = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3));

function pedido(mudancas: object = {}) {
  return {
    id: FOTO,
    fazendaId: FAZENDA,
    eventoId: EVENTO,
    tiradaEm: '2026-12-03T10:00:00.000-04:00',
    latitude: -15.6,
    longitude: -56.1,
    precisaoM: 8,
    jpegBase64: JPEG,
    ...mudancas,
  };
}

function montar(autor: 'quem_chama' | 'outra_pessoa') {
  const gravadas: string[] = [];
  let quemChama = '';
  const servidor = ligarFotosDoCampo(
    (usuarioId) => {
      quemChama = usuarioId;
      return Promise.resolve({ ...usuarioDoCampo('vaqueiro'), id: usuarioId });
    },
    {
      lerAutorDoEvento: () => Promise.resolve(sucesso(autor === 'quem_chama' ? quemChama : 'outra-pessoa')),
      lerEventoDaFoto: (id) => Promise.resolve(sucesso(gravadas.includes(id) ? EVENTO : null)),
      gravar: (foto) => {
        gravadas.push(foto.id);
        return Promise.resolve(sucesso(null));
      },
    },
  );
  return { funcao: definirGuardarFoto(servidor), gravadas };
}

Deno.test('D-729 · guardar-foto', async (t) => {
  await t.step('o autor do evento guarda a foto uma vez só', async () => {
    const { funcao, gravadas } = montar('quem_chama');
    const primeira = await chamarFuncao(funcao, pedido());
    const segunda = await chamarFuncao(funcao, pedido());
    const caminho = `${FAZENDA}/${EVENTO}/${FOTO}.jpg`;
    assert.equal(primeira.status, 200);
    assert.deepEqual(esquemaDaResposta.parse(primeira.corpo), {
      ok: true,
      dados: { caminho, repeticao: 'primeira_vez' },
    });
    assert.deepEqual(esquemaDaResposta.parse(segunda.corpo), {
      ok: true,
      dados: { caminho, repeticao: 'ja_guardada' },
    });
    assert.deepEqual(gravadas, [FOTO]);
  });

  await t.step('foto de outra pessoa é sem permissão e não grava', async () => {
    const { funcao, gravadas } = montar('outra_pessoa');
    const { status, corpo } = await chamarFuncao(funcao, pedido());
    assert.equal(status, 403);
    assert.deepEqual(esquemaDaResposta.parse(corpo), { ok: false, erros: [{ codigo: 'foto_de_outra_pessoa' }] });
    assert.deepEqual(gravadas, []);
  });

  await t.step('base64 que não é JPEG é recusado pela regra', async () => {
    const { funcao } = montar('outra_pessoa');
    const { status, corpo } = await chamarFuncao(funcao, pedido({ jpegBase64: btoa('png?') }));
    assert.equal(status, 422);
    assert.deepEqual(esquemaDaResposta.parse(corpo), { ok: false, erros: [{ codigo: 'foto_invalida' }] });
  });

  await t.step('coordenada fora do contrato é 400', async () => {
    const { funcao } = montar('outra_pessoa');
    const { status } = await chamarFuncao(funcao, pedido({ latitude: 'perto' }));
    assert.equal(status, 400);
  });
});

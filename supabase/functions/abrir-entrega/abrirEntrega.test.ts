import assert from 'node:assert/strict';
import { criarAbrirLinkDaEntrega, type LinkDaEntregaLido, type LinksDaEntrega } from '@central/aplicacao';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import type { Instante } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { cofreDoLinkDaEntrega } from '../_compartilhado/composicao.ts';
import { criarDependenciasEmMemoria } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { CORPO_DO_LINK_INDISPONIVEL, criarManipuladorDoLink } from './abrirEntrega.ts';

const AGORA = instanteDeTeste('2027-01-15T12:00:00Z');
const VENCE_DEPOIS = instanteDeTeste('2027-02-01T12:00:00Z');
const VENCEU_ANTES = instanteDeTeste('2027-01-09T15:00:00Z');
const RENOVADO_ATE = instanteDeTeste('2027-02-14T12:00:00Z');
const REVOGADO_EM = instanteDeTeste('2026-12-20T10:00:00Z');
const ENTREGA = '0190f3a2-7c4e-7a10-9b1d-00000000e301';
const CAMINHO = `0190f3a2-7c4e-7a10-9b1d-0000000000fa/${ENTREGA}.pdf`;
const BASE_HEXADECIMAL = 16;
const BYTES_DO_TOKEN = 32;

function tokenNovo(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(BYTES_DO_TOKEN));
  return [...bytes].map((byte) => byte.toString(BASE_HEXADECIMAL).padStart(2, '0')).join('');
}

type LinkGuardado = { venceEm: Instante; revogadoEm: Instante | null };

function montar() {
  const guardados = new Map<string, LinkDaEntregaLido>();
  const aberturas: string[] = [];
  const links: LinksDaEntrega = {
    lerPeloHash: (tokenHash) => Promise.resolve(guardados.get(tokenHash)),
    registrarAbertura: (linkId) => {
      aberturas.push(linkId);
      return Promise.resolve();
    },
  };
  const abrir = criarAbrirLinkDaEntrega({
    links,
    arquivo: { assinar: (caminho) => Promise.resolve(`https://arquivos.teste/assinado/${caminho}?validade=300`) },
    cofre: cofreDoLinkDaEntrega,
    relogio: criarRelogioEmMemoria(AGORA),
  });
  const manipular = criarManipuladorDoLink(abrir, criarDependenciasEmMemoria());
  const guardar = async (linkId: string, situacao: LinkGuardado) => {
    const token = tokenNovo();
    const hash = await cofreDoLinkDaEntrega.resumir(token);
    guardados.set(hash, { linkId, entregaId: ENTREGA, caminho: CAMINHO, ...situacao });
    return { token, hash };
  };
  const chamar = async (token: string, metodo = 'GET') => {
    const resposta = await manipular(
      new Request(`http://local/abrir-entrega?token=${encodeURIComponent(token)}`, { method: metodo }),
    );
    return {
      status: resposta.status,
      local: resposta.headers.get('location'),
      corpo: await resposta.text(),
      cabecalhos: resposta.headers,
    };
  };
  return { guardados, aberturas, guardar, chamar };
}

Deno.test('D-949 · o link válido abre o PDF por URL assinada e registra a abertura', async () => {
  const { guardar, chamar, aberturas } = montar();
  const { token } = await guardar('link-valido', { venceEm: VENCE_DEPOIS, revogadoEm: null });

  const primeira = await chamar(token);
  const segunda = await chamar(token);

  assert.equal(primeira.status, 302);
  assert.equal(primeira.local, `https://arquivos.teste/assinado/${CAMINHO}?validade=300`);
  assert.equal(segunda.status, 302);
  assert.deepEqual(aberturas, ['link-valido', 'link-valido']);
});

Deno.test('D-949 · o banco recebe só o hash do token, nunca o token', async () => {
  const { guardar, guardados } = montar();
  const { token, hash } = await guardar('link-valido', { venceEm: VENCE_DEPOIS, revogadoEm: null });

  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, token);
  assert.deepEqual([...guardados.keys()], [hash]);
});

Deno.test('D-949 · vencido, revogado e token inválido dão a mesma resposta, sem abrir nada', async () => {
  const { guardar, chamar, aberturas } = montar();
  const vencido = await guardar('link-vencido', { venceEm: VENCEU_ANTES, revogadoEm: null });
  const revogado = await guardar('link-revogado', { venceEm: VENCE_DEPOIS, revogadoEm: REVOGADO_EM });

  const respostas = await Promise.all([
    chamar(vencido.token),
    chamar(revogado.token),
    chamar(tokenNovo()),
    chamar('nao-e-um-token'),
    chamar(''),
  ]);

  for (const resposta of respostas) {
    assert.deepEqual(
      { status: resposta.status, local: resposta.local, corpo: resposta.corpo },
      { status: 404, local: null, corpo: CORPO_DO_LINK_INDISPONIVEL },
    );
  }
  assert.deepEqual(JSON.parse(CORPO_DO_LINK_INDISPONIVEL), { ok: false, erros: [{ codigo: 'link_indisponivel' }] });
  assert.deepEqual(aberturas, []);
});

Deno.test('D-949 · o link renovado volta a abrir com o vencimento novo', async () => {
  const { guardar, chamar, guardados, aberturas } = montar();
  const { token, hash } = await guardar('link-renovado', { venceEm: VENCEU_ANTES, revogadoEm: null });
  assert.equal((await chamar(token)).status, 404);

  const antigo = guardados.get(hash);
  assert.ok(antigo !== undefined);
  guardados.set(hash, { ...antigo, venceEm: RENOVADO_ATE });

  assert.equal((await chamar(token)).status, 302);
  assert.deepEqual(aberturas, ['link-renovado']);
});

Deno.test('abrir-entrega só atende GET', async () => {
  const { guardar, chamar, aberturas } = montar();
  const { token } = await guardar('link-valido', { venceEm: VENCE_DEPOIS, revogadoEm: null });

  assert.equal((await chamar(token, 'POST')).status, 405);
  assert.deepEqual(aberturas, []);
});

Deno.test('a sonda do Publicar recebe 204 no OPTIONS, com os métodos aceitos e sem CORS, e nada é aberto', async () => {
  const { guardar, chamar, aberturas } = montar();
  const { token } = await guardar('link-valido', { venceEm: VENCE_DEPOIS, revogadoEm: null });

  const sonda = await chamar(token, 'OPTIONS');

  assert.equal(sonda.status, 204);
  assert.equal(sonda.corpo, '');
  assert.equal(sonda.local, null);
  assert.equal(sonda.cabecalhos.get('allow'), 'GET, OPTIONS');
  assert.equal(sonda.cabecalhos.get('access-control-allow-origin'), null);
  assert.equal((await chamar(token, 'HEAD')).status, 405);
  assert.deepEqual(aberturas, []);
});

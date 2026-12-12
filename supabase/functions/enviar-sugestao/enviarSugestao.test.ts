import assert from 'node:assert/strict';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO as I, usuarioDoCampo } from '@central/dominio/testes';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { montarSugestoesEmMemoria } from '../_compartilhado/testes/sugestoesEmMemoria.ts';
import { definirEnviarSugestao } from './enviarSugestao.ts';

const SUGESTAO = '0190f3a2-7c4e-7a10-9b1d-00000000e301';
const EVENTO = '0190f3a2-7c4e-7a10-9b1d-00000000e302';

const CONSULTOR: Omit<UsuarioParaAutorizar, 'id'> = {
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

function funcaoDe(usuario: Omit<UsuarioParaAutorizar, 'id'>) {
  return definirEnviarSugestao(montarSugestoesEmMemoria(usuario, []).servidor);
}

Deno.test('D-337 · D-1029 · enviar-sugestao do consultor', async (t) => {
  await t.step('o consultor transforma a marca, descarta com motivo e marca à mão', async () => {
    const funcao = funcaoDe(CONSULTOR);
    const sugerir = { acao: 'sugerir', fazendaId: I.fazenda, sugestaoId: SUGESTAO, sacos: 4 };
    assert.equal((await chamarFuncao(funcao, sugerir)).status, 200);
    const descartar = { acao: 'descartar', fazendaId: I.fazenda, sugestaoId: SUGESTAO, motivo: 'conferi' };
    assert.equal((await chamarFuncao(funcao, descartar)).status, 200);
    const marcar = { acao: 'marcar', fazendaId: I.fazenda, eventoId: EVENTO, sacos: 2, motivo: 'lote pequeno' };
    assert.equal((await chamarFuncao(funcao, marcar)).status, 200);
  });

  await t.step('admin e gerente da fazenda não sugerem: 403 tipado', async () => {
    for (const usuario of [usuarioDoCampo('admin'), usuarioDoCampo('gerente')]) {
      const { status, corpo } = await chamarFuncao(funcaoDe(usuario), {
        acao: 'sugerir',
        fazendaId: I.fazenda,
        sugestaoId: SUGESTAO,
        sacos: 4,
      });
      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sugestao_so_pela_equipe_maxima' }] });
    }
  });

  await t.step('descartar e marcar sem motivo são recusados na entrada', async () => {
    const funcao = funcaoDe(CONSULTOR);
    const descartar = { acao: 'descartar', fazendaId: I.fazenda, sugestaoId: SUGESTAO, motivo: '' };
    assert.equal((await chamarFuncao(funcao, descartar)).status, 400);
    const marcar = { acao: 'marcar', fazendaId: I.fazenda, eventoId: EVENTO, sacos: 0, motivo: 'x' };
    assert.equal((await chamarFuncao(funcao, marcar)).status, 400);
  });
});

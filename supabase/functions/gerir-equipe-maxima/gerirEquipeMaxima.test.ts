import assert from 'node:assert/strict';
import { criarEquipeMaximaEmMemoria } from '@central/aplicacao/testes';
import type { MembroDaEquipeMaxima } from '@central/dominio';
import { ligarEquipeMaxima } from '../_compartilhado/equipeMaxima.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { TOKEN_SO_COM_A_SENHA, USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirGerirEquipeMaxima } from './gerirEquipeMaxima.ts';

const NORTE = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const SUL = '0190f3a2-7c4e-7a10-9b1d-0000000000b2';
const CONSULTOR_NORTE = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const CONSULTOR_SUL = '0190f3a2-7c4e-7a10-9b1d-0000000000c2';
const OUTRA_DIRETORIA = '0190f3a2-7c4e-7a10-9b1d-0000000000d2';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-0000000000e1';

const lugar = (
  usuarioId: string,
  papel: MembroDaEquipeMaxima['lugares'][number]['papel'],
  regiaoId: string | null,
) => ({
  usuarioId,
  ativo: true,
  lugares: [{ papel, regiaoId, ativo: true }],
});

function montar(papelDoAutor: 'gestor' | 'diretoria') {
  const memoria = criarEquipeMaximaEmMemoria(
    [
      lugar(USUARIO_DE_TESTE.id, papelDoAutor, papelDoAutor === 'gestor' ? NORTE : null),
      lugar(OUTRA_DIRETORIA, 'diretoria', null),
      lugar(CONSULTOR_NORTE, 'consultor', NORTE),
      lugar(CONSULTOR_SUL, 'consultor', SUL),
    ],
    [
      { clienteId: 'cliente-1', consultorId: CONSULTOR_NORTE, regiaoDoCliente: NORTE },
      { clienteId: 'cliente-2', consultorId: CONSULTOR_NORTE, regiaoDoCliente: NORTE },
    ],
  );
  return { memoria, funcao: definirGerirEquipeMaxima(ligarEquipeMaxima(memoria)) };
}

const desativar = (usuarioId: string) => ({ chave: CHAVE, usuarioId, comando: { tipo: 'desativar' } });

Deno.test('gerir-equipe-maxima desativa, reativa e troca papel (D-942, D-986)', async (t) => {
  await t.step('o gestor desativa consultor da região: 200, sessões cortadas e clientes para o gestor', async () => {
    const { memoria, funcao } = montar('gestor');
    const { status, corpo } = await chamarFuncao(funcao, desativar(CONSULTOR_NORTE));
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { clientes: 2, paraGestor: 2, paraDiretoria: 0 } });
    assert.deepEqual([...memoria.sessoesCortadas], [CONSULTOR_NORTE]);
  });

  await t.step('o gestor não desativa consultor de outra região: 403 sem cortar sessão', async () => {
    const { memoria, funcao } = montar('gestor');
    const { status, corpo } = await chamarFuncao(funcao, desativar(CONSULTOR_SUL));
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'fora_do_alcance_na_equipe_maxima' }] });
    assert.equal(memoria.sessoesCortadas.size, 0);
  });

  await t.step('ninguém desativa a si mesmo: 403', async () => {
    const { funcao } = montar('diretoria');
    const { status, corpo } = await chamarFuncao(funcao, desativar(USUARIO_DE_TESTE.id));
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'nao_muda_o_proprio_acesso' }] });
  });

  await t.step('gestor sem região é regra: 422', async () => {
    const { funcao } = montar('diretoria');
    const { status } = await chamarFuncao(funcao, {
      chave: CHAVE,
      usuarioId: CONSULTOR_SUL,
      comando: { tipo: 'trocar_papel', papel: 'gestor', regiaoId: null },
    });
    assert.equal(status, 422);
  });

  await t.step('papel desconhecido é entrada inválida: 400', async () => {
    const { funcao } = montar('diretoria');
    const { status } = await chamarFuncao(funcao, {
      chave: CHAVE,
      usuarioId: CONSULTOR_SUL,
      comando: { tipo: 'trocar_papel', papel: 'estagiario', regiaoId: null },
    });
    assert.equal(status, 400);
  });

  await t.step('D-740 · a diretoria só com a senha não muda ninguém', async () => {
    const { memoria, funcao } = montar('diretoria');
    const { status } = await chamarFuncao(funcao, desativar(CONSULTOR_SUL), TOKEN_SO_COM_A_SENHA);
    assert.equal(status, 403);
    assert.equal(memoria.gravados.length, 0);
  });
});

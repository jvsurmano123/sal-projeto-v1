import assert from 'node:assert/strict';
import { sucesso, type PessoaNaFazendaParaCapataz, type UsuarioParaAutorizar } from '@central/dominio';
import type { ServidorDosCapatazes } from '../_compartilhado/estruturaDaFazenda.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirDefinirCapatazes } from './definirCapatazes.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-00000000e401';
const RETIRO = '0190f3a2-7c4e-7a10-9b1d-00000000e402';
const CAPATAZ = '0190f3a2-7c4e-7a10-9b1d-00000000e403';
const CONSULTOR: UsuarioParaAutorizar = {
  id: '0190f3a2-7c4e-7a10-9b1d-00000000e404',
  equipeMaxima: ['consultor'],
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
};

const PESSOAS: ReadonlyArray<PessoaNaFazendaParaCapataz> = [
  { usuarioId: CAPATAZ, perfil: 'capataz', ativo: true },
  { usuarioId: '0190f3a2-7c4e-7a10-9b1d-00000000e405', perfil: 'gerente', ativo: true },
];

const CAPATAZ_DA_FAZENDA = { papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'capataz', retiros: [] } as const;

function servidorQue(pessoas: ReadonlyArray<PessoaNaFazendaParaCapataz>): ServidorDosCapatazes {
  return {
    lerPessoas: () => Promise.resolve(sucesso(pessoas)),
    definir: (pedido) => Promise.resolve(sucesso({ id: pedido.retiroId, usuarioIds: [...pedido.usuarioIds] })),
  };
}

Deno.test('D-991 · definir-capatazes', async (t) => {
  await t.step('atribui um capataz ativo da fazenda ao retiro', async () => {
    const funcao = definirDefinirCapatazes(servidorQue(PESSOAS), () => Promise.resolve(CONSULTOR));
    const { status, corpo } = await chamarFuncao(funcao, {
      chave: RETIRO,
      id: RETIRO,
      comando: { fazendaId: FAZENDA, usuarioIds: [CAPATAZ] },
    });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: RETIRO, usuarioIds: [CAPATAZ] } });
  });

  await t.step('recusa pessoa que não é capataz', async () => {
    const funcao = definirDefinirCapatazes(servidorQue(PESSOAS), () => Promise.resolve(CONSULTOR));
    const { status, corpo } = await chamarFuncao(funcao, {
      chave: RETIRO,
      id: RETIRO,
      comando: { fazendaId: FAZENDA, usuarioIds: ['0190f3a2-7c4e-7a10-9b1d-00000000e405'] },
    });
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'pessoa_nao_e_capataz' }] });
  });

  await t.step('recusa usuário que não é da fazenda', async () => {
    const funcao = definirDefinirCapatazes(servidorQue(PESSOAS), () => Promise.resolve(CONSULTOR));
    const { status } = await chamarFuncao(funcao, {
      chave: RETIRO,
      id: RETIRO,
      comando: { fazendaId: FAZENDA, usuarioIds: ['0190f3a2-7c4e-7a10-9b1d-00000000e499'] },
    });
    assert.equal(status, 422);
  });

  await t.step('quem não é da fazenda recebe 403', async () => {
    const funcao = definirDefinirCapatazes(servidorQue(PESSOAS), () => Promise.resolve({ ...CONSULTOR, vinculos: [] }));
    const { status } = await chamarFuncao(funcao, {
      chave: RETIRO,
      id: RETIRO,
      comando: { fazendaId: FAZENDA, usuarioIds: [] },
    });
    assert.equal(status, 403);
  });

  await t.step('o capataz da própria fazenda recebe 403 por perfil', async () => {
    const funcao = definirDefinirCapatazes(servidorQue(PESSOAS), () =>
      Promise.resolve({ ...CONSULTOR, equipeMaxima: [], vinculos: [CAPATAZ_DA_FAZENDA] }),
    );
    const { status, corpo } = await chamarFuncao(funcao, {
      chave: RETIRO,
      id: RETIRO,
      comando: { fazendaId: FAZENDA, usuarioIds: [] },
    });
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  });
});

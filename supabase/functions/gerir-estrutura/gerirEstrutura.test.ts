import assert from 'node:assert/strict';
import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import type { ServidorDaEstrutura } from '../_compartilhado/estruturaDaFazenda.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerirEstrutura } from './gerirEstrutura.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-00000000e301';
const RETIRO = '0190f3a2-7c4e-7a10-9b1d-00000000e302';
const CURRAL = '0190f3a2-7c4e-7a10-9b1d-00000000e303';
const PASTO = '0190f3a2-7c4e-7a10-9b1d-00000000e304';
const CONSULTOR: UsuarioParaAutorizar = {
  id: '0190f3a2-7c4e-7a10-9b1d-00000000e305',
  equipeMaxima: ['consultor'],
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
};

const CAPATAZ_DA_FAZENDA = { papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'capataz', retiros: [] } as const;

function servidorQue(executar: ServidorDaEstrutura['executar']): ServidorDaEstrutura {
  return { executar };
}

const servidorQueGrava = servidorQue((pedido) => Promise.resolve(sucesso({ id: pedido.id })));

Deno.test('T-280 · gerir-estrutura', async (t) => {
  await t.step('cria curral, cocho, pluviômetro e sistema de terminação', async () => {
    const funcao = definirGerirEstrutura(servidorQueGrava, () => Promise.resolve(CONSULTOR));
    const comandos = [
      {
        tipo: 'salvar_curral',
        fazendaId: FAZENDA,
        retiroId: RETIRO,
        sistemaDeTerminacaoId: null,
        nome: 'Curral 1',
        modo: 'criar',
      },
      {
        tipo: 'salvar_cocho',
        fazendaId: FAZENDA,
        pastoId: PASTO,
        nome: 'Cocho 1',
        principal: true,
        modo: 'criar',
      },
      { tipo: 'salvar_pluviometro', fazendaId: FAZENDA, retiroId: RETIRO, nome: 'Pluviômetro 1', modo: 'criar' },
      { tipo: 'salvar_sistema_de_terminacao', fazendaId: FAZENDA, nome: 'Confinamento', modo: 'criar' },
    ];
    for (const comando of comandos) {
      const { status, corpo } = await chamarFuncao(funcao, { chave: CURRAL, id: CURRAL, comando });
      assert.equal(status, 200);
      assert.deepEqual(corpo, { ok: true, dados: { id: CURRAL } });
    }
  });

  await t.step('edita e inativa', async () => {
    const funcao = definirGerirEstrutura(servidorQueGrava, () => Promise.resolve(CONSULTOR));
    const comandos = [
      {
        tipo: 'salvar_curral',
        fazendaId: FAZENDA,
        retiroId: RETIRO,
        sistemaDeTerminacaoId: null,
        nome: 'Curral do fundo',
        modo: 'editar',
      },
      { tipo: 'inativar_curral', fazendaId: FAZENDA },
      { tipo: 'inativar_cocho', fazendaId: FAZENDA },
      { tipo: 'inativar_pluviometro', fazendaId: FAZENDA },
      { tipo: 'inativar_sistema_de_terminacao', fazendaId: FAZENDA },
    ];
    for (const comando of comandos) {
      const { status } = await chamarFuncao(funcao, { chave: CURRAL, id: CURRAL, comando });
      assert.equal(status, 200);
    }
  });

  await t.step('nome repetido volta como recusa de regra', async () => {
    const funcao = definirGerirEstrutura(
      servidorQue(() => Promise.resolve({ ok: false, erro: { codigo: 'nome_repetido' } })),
      () => Promise.resolve(CONSULTOR),
    );
    const { status, corpo } = await chamarFuncao(funcao, {
      chave: CURRAL,
      id: CURRAL,
      comando: {
        tipo: 'salvar_curral',
        fazendaId: FAZENDA,
        retiroId: RETIRO,
        sistemaDeTerminacaoId: null,
        nome: 'Curral 1',
        modo: 'criar',
      },
    });
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'nome_repetido' }] });
  });

  await t.step('cocho sem pasto é recusado na entrada', async () => {
    const funcao = definirGerirEstrutura(servidorQueGrava, () => Promise.resolve(CONSULTOR));
    const { status } = await chamarFuncao(funcao, {
      chave: CURRAL,
      id: CURRAL,
      comando: {
        tipo: 'salvar_cocho',
        fazendaId: FAZENDA,
        pastoId: null,
        nome: 'Cocho 1',
        principal: false,
        modo: 'criar',
      },
    });
    assert.equal(status, 400);
  });

  await t.step('quem não é da fazenda recebe 403', async () => {
    const funcao = definirGerirEstrutura(servidorQueGrava, () => Promise.resolve({ ...CONSULTOR, vinculos: [] }));
    const { status } = await chamarFuncao(funcao, {
      chave: CURRAL,
      id: CURRAL,
      comando: { tipo: 'salvar_sistema_de_terminacao', fazendaId: FAZENDA, nome: 'Confinamento', modo: 'criar' },
    });
    assert.equal(status, 403);
  });

  await t.step('o capataz da própria fazenda recebe 403 por perfil', async () => {
    const funcao = definirGerirEstrutura(servidorQueGrava, () =>
      Promise.resolve({ ...CONSULTOR, equipeMaxima: [], vinculos: [CAPATAZ_DA_FAZENDA] }),
    );
    const { status, corpo } = await chamarFuncao(funcao, {
      chave: CURRAL,
      id: CURRAL,
      comando: { tipo: 'salvar_sistema_de_terminacao', fazendaId: FAZENDA, nome: 'Confinamento', modo: 'criar' },
    });
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  });
});

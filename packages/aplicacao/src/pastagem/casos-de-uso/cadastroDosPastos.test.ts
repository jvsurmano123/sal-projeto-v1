import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  FAZENDA_EXEMPLO,
  RETIRO_DA_SEDE,
  RETIRO_DO_CORREGO,
  VAQUEIRO,
  idDoPasto,
} from '../../testes/fazendaExemplo.ts';
import { PASTO_VEDADO, criarPastosDaFazendaExemploEmMemoria } from '../../testes/pastosDaFazendaExemplo.ts';
import { criarAlterarCadastroDoPasto } from './alterarCadastroDoPasto.ts';
import { criarCadastrarPasto } from './cadastrarPasto.ts';
import { criarConsultarPastos } from './consultarPastos.ts';
import { criarInativarPastos } from './inativarPastos.ts';

const AGORA = instanteDeTeste('2026-12-02T15:00:00Z');
const PASTO_SEM_LOTE = 2;
const PASTO_COM_LOTE = 1;

function montarCenario() {
  const exemplo = criarPastosDaFazendaExemploEmMemoria();
  const relogio = criarRelogioEmMemoria(AGORA);
  const doCadastro = {
    pastagem: exemplo.pastagem,
    cadastro: exemplo.cadastroDaPastagem,
    pastos: exemplo.pastagem,
    relogio,
  };
  const consultarPastos = criarConsultarPastos({
    pastagem: exemplo.pastagem,
    padroes: exemplo.padroes,
    rebanho: exemplo.rebanho,
    cadastro: exemplo.cadastroDaPastagem,
    relogio,
  });
  return {
    exemplo,
    cadastrarPasto: criarCadastrarPasto({ ...doCadastro, ids: exemplo.ids }),
    alterarCadastroDoPasto: criarAlterarCadastroDoPasto(doCadastro),
    inativarPastos: criarInativarPastos({ ...doCadastro, rebanho: exemplo.rebanho }),
    pastosListados: async () => {
      const consultado = await consultarPastos({ usuario: CONSULTOR_RESPONSAVEL, fazendaId: FAZENDA_EXEMPLO.id });
      return consultado.ok ? consultado.valor.retiros.flatMap((retiro) => retiro.pastos) : [];
    },
  };
}

describe('T-230 · cadastrarPasto: "+ Novo pasto" grava nome, retiro e área formada com autor e hora', () => {
  it('o pasto novo ganha id pela porta, entra na lista "a revisar" e espera a forrageira e a AEE', async () => {
    const { cadastrarPasto, pastosListados } = montarCenario();

    const cadastrado = await cadastrarPasto({
      usuario: CONSULTOR_RESPONSAVEL,
      fazendaId: FAZENDA_EXEMPLO.id,
      nome: 'Capão Novo',
      retiroId: RETIRO_DA_SEDE,
      areaFormada: 42.5,
    });

    expect(cadastrado).toEqual({
      ok: true,
      valor: {
        fazendaId: FAZENDA_EXEMPLO.id,
        pastoId: 'pasto-novo-1',
        nome: 'Capão Novo',
        retiroId: RETIRO_DA_SEDE,
        areaFormada: 42.5,
        areaCalculada: null,
        valeACalculada: false,
        autorId: CONSULTOR_RESPONSAVEL.id,
        registradoEm: AGORA,
      },
    });
    const novo = (await pastosListados()).find((pasto) => pasto.pastoId === 'pasto-novo-1');
    expect(novo?.lotacao.situacao).toBe('sem_parametros');
  });

  it('recusa o nome de outro pasto da fazenda', async () => {
    const { cadastrarPasto } = montarCenario();

    const cadastrado = await cadastrarPasto({
      usuario: CONSULTOR_RESPONSAVEL,
      fazendaId: FAZENDA_EXEMPLO.id,
      nome: 'pasto 01',
      retiroId: RETIRO_DA_SEDE,
      areaFormada: 10,
    });

    expect(cadastrado).toEqual({ ok: false, erro: { codigo: 'nome_do_pasto_repetido', nome: 'pasto 01' } });
  });

  it('D-714 · o vaqueiro e o consultor de outra fazenda não cadastram pasto', async () => {
    const { cadastrarPasto } = montarCenario();
    const pedido = { fazendaId: FAZENDA_EXEMPLO.id, nome: 'Novo', retiroId: RETIRO_DA_SEDE, areaFormada: 10 };

    expect((await cadastrarPasto({ ...pedido, usuario: VAQUEIRO })).ok).toBe(false);
    expect((await cadastrarPasto({ ...pedido, usuario: CONSULTOR_DE_OUTRA_FAZENDA })).ok).toBe(false);
  });
});

describe('T-231 · alterarCadastroDoPasto: troca o retiro e a área formada, e a lotação recalcula', () => {
  it('o pasto muda de retiro e de área formada na lista', async () => {
    const { alterarCadastroDoPasto, pastosListados } = montarCenario();

    const alterado = await alterarCadastroDoPasto({
      usuario: CONSULTOR_RESPONSAVEL,
      fazendaId: FAZENDA_EXEMPLO.id,
      pastoId: idDoPasto(PASTO_SEM_LOTE),
      nome: 'Pasto 02',
      retiroId: RETIRO_DO_CORREGO,
      areaFormada: 80,
    });

    expect(alterado.ok).toBe(true);
    const pasto = (await pastosListados()).find((candidato) => candidato.pastoId === idDoPasto(PASTO_SEM_LOTE));
    expect([pasto?.retiroId, pasto?.areaFormada]).toEqual([RETIRO_DO_CORREGO, 80]);
  });

  it('recusa o pasto que não existe e a área zerada', async () => {
    const { alterarCadastroDoPasto } = montarCenario();
    const pedido = {
      usuario: CONSULTOR_RESPONSAVEL,
      fazendaId: FAZENDA_EXEMPLO.id,
      nome: 'Pasto 02',
      retiroId: RETIRO_DA_SEDE,
    };

    expect(await alterarCadastroDoPasto({ ...pedido, pastoId: 'pasto-x', areaFormada: 10 })).toEqual({
      ok: false,
      erro: { codigo: 'pasto_nao_encontrado', fazendaId: FAZENDA_EXEMPLO.id, pastoId: 'pasto-x' },
    });
    expect(await alterarCadastroDoPasto({ ...pedido, pastoId: idDoPasto(PASTO_SEM_LOTE), areaFormada: 0 })).toEqual({
      ok: false,
      erro: { codigo: 'area_formada_invalida', informado: 0 },
    });
  });
});

describe('D-826 · inativarPastos: "Excluir selecionados" inativa, sem apagar', () => {
  it('os pastos sem animais saem da lista', async () => {
    const { inativarPastos, pastosListados } = montarCenario();
    const pastoIds = [idDoPasto(PASTO_SEM_LOTE), idDoPasto(PASTO_VEDADO)];

    const inativado = await inativarPastos({ usuario: CONSULTOR_RESPONSAVEL, fazendaId: FAZENDA_EXEMPLO.id, pastoIds });

    expect(inativado).toEqual({
      ok: true,
      valor: { fazendaId: FAZENDA_EXEMPLO.id, pastoIds, autorId: CONSULTOR_RESPONSAVEL.id, inativadosEm: AGORA },
    });
    const restantes = (await pastosListados()).map((pasto) => pasto.pastoId);
    expect(restantes).not.toContain(idDoPasto(PASTO_SEM_LOTE));
    expect(restantes).not.toContain(idDoPasto(PASTO_VEDADO));
  });

  it('pasto com lote ativo impede a exclusão: nada é inativado', async () => {
    const { inativarPastos, pastosListados } = montarCenario();

    const inativado = await inativarPastos({
      usuario: CONSULTOR_RESPONSAVEL,
      fazendaId: FAZENDA_EXEMPLO.id,
      pastoIds: [idDoPasto(PASTO_SEM_LOTE), idDoPasto(PASTO_COM_LOTE)],
    });

    expect(inativado).toEqual({
      ok: false,
      erro: {
        codigo: 'pasto_com_animais',
        pastos: [{ pastoId: idDoPasto(PASTO_COM_LOTE), nome: 'Pasto 01', cabecas: 146 }],
      },
    });
    expect((await pastosListados()).map((pasto) => pasto.pastoId)).toContain(idDoPasto(PASTO_SEM_LOTE));
  });

  it('D-714 · o vaqueiro não exclui pasto', async () => {
    const { inativarPastos } = montarCenario();

    const inativado = await inativarPastos({
      usuario: VAQUEIRO,
      fazendaId: FAZENDA_EXEMPLO.id,
      pastoIds: [idDoPasto(PASTO_SEM_LOTE)],
    });

    expect(inativado.ok).toBe(false);
  });
});

describe('T-230 · a lista traz os cochos de cada pasto', () => {
  it('o pasto 1 tem 1 cocho e o pasto 2 tem 2', async () => {
    const { pastosListados } = montarCenario();

    const pastos = await pastosListados();

    expect(
      [PASTO_COM_LOTE, PASTO_SEM_LOTE].map(
        (numero) => pastos.find((pasto) => pasto.pastoId === idDoPasto(numero))?.cochos,
      ),
    ).toEqual([1, 2]);
  });
});

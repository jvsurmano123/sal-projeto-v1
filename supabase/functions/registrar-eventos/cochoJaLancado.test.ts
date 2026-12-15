import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDosEventosRegistrados } from '@central/contratos';
import type { EventoDoPacote, LancamentoDoCampo, PayloadsDoCampo, PerfilDaFazenda } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDosEventosRegistrados);
const SEGREDO = 'a'.repeat(43);
const ANTERIOR = '00000000-0000-4000-8952-000000000031';
const OUTRA_PESSOA = '00000000-0000-4000-8952-000000000032';

const DISTRIBUICAO: PayloadsDoCampo['distribuicao'] = {
  cochoId: IDS_DO_CAMPO.cochoBuriti,
  loteId: IDS_DO_CAMPO.loteGarrotes,
  suplementoId: IDS_DO_CAMPO.mineral,
  sacos: 9,
  instrucaoSacos: 1,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

function anterior(autorId: string): EventoDoPacote {
  return {
    id: ANTERIOR,
    tipo: 'distribuicao',
    diaFato: '2026-12-03',
    registradoEm: '2026-12-03T11:12:00.000Z',
    autorId,
    situacao: 'aceito',
    payload: { ...DISTRIBUICAO },
  };
}

function correcao(): LancamentoDoCampo {
  return lancamentoDeTeste({
    tipo: 'distribuicao',
    payload: { ...DISTRIBUICAO, sacos: 7, corrigeLancamentoId: ANTERIOR },
  });
}

async function corrigirComo(perfil: PerfilDaFazenda, autorDoAnterior: string) {
  const pacote = pacoteDoCampoDeTeste({ versoes: {}, eventos: [anterior(autorDoAnterior)] });
  const { servidor, lancamentos } = montarServidorDoCampoEmMemoria(perfil, [], { pacote });
  const corpo = {
    fazendaId: IDS_DO_CAMPO.fazenda,
    aparelhoId: 'celular-a',
    segredoDoAparelho: SEGREDO,
    eventos: [correcao()],
  };
  const { status, corpo: resposta } = await chamarFuncao(definirRegistrarEventos(servidor), corpo);
  const lida = esquemaDaResposta.parse(resposta);
  assert.equal(status, 200);
  assert.ok(lida.ok);
  const resultados = lida.dados.resultados.map(({ situacao, erro }) => [situacao, erro?.codigo ?? null]);
  const atual = lancamentos.pacoteAtual();
  return {
    resultados,
    gravados: lancamentos.gravados().length,
    sacosDoAnterior: atual.eventos.find(({ id }) => id === ANTERIOR)?.payload['sacos'],
    eventos: atual.eventos.length,
    sacosProntos: atual.suplementos.find(({ id }) => id === IDS_DO_CAMPO.mineral)?.sacos,
  };
}

Deno.test('D-952 · cocho já lançado no dia: corrigir a anterior no servidor', async (t) => {
  await t.step('o capataz corrige o próprio lançamento e o anterior passa a valer a quantidade nova', async () => {
    const corrigido = await corrigirComo('capataz', USUARIO_DE_TESTE.id);
    assert.deepEqual(corrigido.resultados, [['aceito', null]]);
    assert.equal(corrigido.gravados, 1);
    assert.equal(corrigido.sacosDoAnterior, 7);
    assert.equal(corrigido.eventos, 1);
    assert.equal(corrigido.sacosProntos, 14);
  });

  await t.step('o capataz não corrige o lançamento de outra pessoa', async () => {
    const recusado = await corrigirComo('capataz', OUTRA_PESSOA);
    assert.deepEqual(recusado.resultados, [['recusado', 'evento_de_outra_pessoa']]);
    assert.equal(recusado.gravados, 0);
    assert.equal(recusado.sacosDoAnterior, 9);
  });

  await t.step('o gerente corrige o lançamento de outra pessoa', async () => {
    const corrigido = await corrigirComo('gerente', OUTRA_PESSOA);
    assert.deepEqual(corrigido.resultados, [['aceito', null]]);
    assert.equal(corrigido.sacosDoAnterior, 7);
  });
});

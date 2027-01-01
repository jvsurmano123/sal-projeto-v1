import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDosEventosRegistrados } from '@central/contratos';
import type { LancamentoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste } from '@central/dominio/testes';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDosEventosRegistrados);
const SACOS_ACIMA_DO_ESTOQUE = 5000;

function distribuicao(sacos: number, corrigeLancamentoId?: string): LancamentoDoCampo {
  return lancamentoDeTeste({
    tipo: 'distribuicao',
    payload: {
      cochoId: IDS_DO_CAMPO.cochoBuriti,
      loteId: IDS_DO_CAMPO.loteGarrotes,
      suplementoId: IDS_DO_CAMPO.mineral,
      sacos,
      instrucaoSacos: 1,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      ...(corrigeLancamentoId === undefined ? {} : { corrigeLancamentoId }),
    },
  });
}

function montar() {
  const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz');
  const enviar = async (...eventos: ReadonlyArray<unknown>) => {
    const { corpo } = await chamarFuncao(definirRegistrarEventos(servidor), {
      fazendaId: IDS_DO_CAMPO.fazenda,
      aparelhoId: 'celular-a',
      segredoDoAparelho: 'a'.repeat(43),
      eventos,
    });
    const lida = esquemaDaResposta.parse(corpo);
    assert.ok(lida.ok);
    return lida.dados.resultados.map(({ situacao, repeticao, erro }) => [situacao, repeticao, erro?.codigo ?? null]);
  };
  return { enviar, gravados: () => lancamentos.gravados().map(({ lancamento }) => lancamento.id) };
}

Deno.test('SAA-263 · em revisão, a resposta leva a causa na primeira vez e não inventa na repetição', async () => {
  const { enviar } = montar();
  const semEstoque = distribuicao(SACOS_ACIMA_DO_ESTOQUE);
  assert.deepEqual(await enviar(semEstoque), [['em_revisao', 'primeira_vez', 'produto_pronto_insuficiente']]);
  assert.deepEqual(await enviar(semEstoque), [['em_revisao', 'ja_gravado', null]]);
});

Deno.test('SAA-263 · quem depende de um lançamento com formato inválido espera, e os outros são gravados', async () => {
  const { enviar, gravados } = montar();
  const original = distribuicao(1);
  const correcao = distribuicao(2, original.id);
  const outro = distribuicao(1);
  assert.deepEqual(await enviar({ ...original, diaFato: 'ontem' }, correcao, outro), [
    ['recusado', 'primeira_vez', 'lancamento_invalido'],
    ['nao_processado', 'primeira_vez', 'falha_no_servidor'],
    ['aceito', 'primeira_vez', null],
  ]);
  assert.deepEqual(gravados(), [outro.id]);
});

import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDosEventosRegistrados } from '@central/contratos';
import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste } from '@central/dominio/testes';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDosEventosRegistrados);

const TRANSFERENCIA_ENTRE_RETIROS: FatoDoCampo = {
  tipo: 'transferencia',
  payload: {
    loteId: IDS_DO_CAMPO.loteGarrotes,
    destinos: [
      {
        pastoId: IDS_DO_CAMPO.pastoSul,
        juntarComLoteId: null,
        novoNome: null,
        linhas: [{ composicaoId: IDS_DO_CAMPO.linhaGarrotes, cabecas: 100 }],
      },
    ],
  },
};

const MORTE: FatoDoCampo = {
  tipo: 'morte',
  payload: {
    loteId: IDS_DO_CAMPO.loteGarrotes,
    composicaoId: IDS_DO_CAMPO.linhaGarrotes,
    cabecas: 1,
    causaId: IDS_DO_CAMPO.raiva,
    descricao: null,
    observacao: null,
  },
};

const PESAGEM: FatoDoCampo = {
  tipo: 'pesagem',
  payload: {
    loteId: IDS_DO_CAMPO.loteGarrotes,
    linhas: [{ composicaoId: IDS_DO_CAMPO.linhaGarrotes, pesoMedioKg: 320, animaisPesados: 10 }],
  },
};

function remessa(...eventos: ReadonlyArray<unknown>) {
  return { fazendaId: IDS_DO_CAMPO.fazenda, aparelhoId: 'celular-a', segredoDoAparelho: 'a'.repeat(43), eventos };
}

async function enviar(funcao: ReturnType<typeof definirRegistrarEventos>, corpo: unknown) {
  const { status, corpo: resposta } = await chamarFuncao(funcao, corpo);
  const lida = esquemaDaResposta.parse(resposta);
  assert.equal(status, 200);
  assert.ok(lida.ok);
  return lida.dados.resultados.map(({ situacao, erro }) => [situacao, erro?.codigo ?? null]);
}

Deno.test('C4 · D-991 · registrar-eventos recusa lançamento no lote a caminho com erro tipado', async () => {
  const { servidor } = montarServidorDoCampoEmMemoria('capataz');
  const resultados = await enviar(
    definirRegistrarEventos(servidor),
    remessa(lancamentoDeTeste(TRANSFERENCIA_ENTRE_RETIROS), lancamentoDeTeste(MORTE), lancamentoDeTeste(PESAGEM)),
  );
  assert.deepEqual(resultados, [
    ['aguardando_aprovacao', null],
    ['recusado', 'lote_a_caminho'],
    ['recusado', 'lote_a_caminho'],
  ]);
});

Deno.test('C4 · registrar-eventos recusa o reenvio do que não foi rejeitado', async () => {
  const { servidor } = montarServidorDoCampoEmMemoria('capataz');
  const pendente = lancamentoDeTeste(TRANSFERENCIA_ENTRE_RETIROS);
  const reenvio = lancamentoDeTeste(TRANSFERENCIA_ENTRE_RETIROS, { corrigeEventoId: pendente.id });
  const resultados = await enviar(definirRegistrarEventos(servidor), remessa(pendente, reenvio));
  assert.deepEqual(resultados, [
    ['aguardando_aprovacao', null],
    ['recusado', 'reenvio_invalido'],
  ]);
});

Deno.test('C4 · o aparelho não se declara como a central', async () => {
  const { servidor } = montarServidorDoCampoEmMemoria('capataz');
  const corpo = { ...remessa(lancamentoDeTeste(TRANSFERENCIA_ENTRE_RETIROS)), aparelhoId: 'central' };
  const { status, corpo: resposta } = await chamarFuncao(definirRegistrarEventos(servidor), corpo);
  assert.notEqual(status, 200);
  assert.equal(esquemaDaResposta.parse(resposta).ok, false);
});

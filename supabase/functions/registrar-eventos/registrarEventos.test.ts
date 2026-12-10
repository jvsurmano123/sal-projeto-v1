import assert from 'node:assert/strict';
import {
  converterParaAVersaoAtual,
  EXEMPLO_DA_DISTRIBUICAO_VERSAO_2,
  EXEMPLOS_POR_VERSAO,
  esquemaDoLancamentoNaVersao,
  versaoDoPayload,
  esquemaDeRespostaDaFuncao,
  esquemaDoLancamentoDoCampo,
  esquemaDosEventosRegistrados,
} from '@central/contratos';
import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste } from '@central/dominio/testes';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { chamarFuncao, FAZENDA_DE_OUTRA_CARTEIRA } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDosEventosRegistrados);
const SEGREDO = 'a'.repeat(43);

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: IDS_DO_CAMPO.cochoBuriti,
    loteId: IDS_DO_CAMPO.loteGarrotes,
    suplementoId: IDS_DO_CAMPO.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const DISTRIBUICAO_RETROATIVA: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: IDS_DO_CAMPO.cochoBuriti,
    loteId: IDS_DO_CAMPO.loteGarrotes,
    suplementoId: IDS_DO_CAMPO.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'retroativo',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const TRANSFERENCIA_NO_MESMO_RETIRO: FatoDoCampo = {
  tipo: 'transferencia',
  payload: {
    loteId: IDS_DO_CAMPO.loteGarrotes,
    destinos: [
      {
        pastoId: IDS_DO_CAMPO.pastoIpe,
        juntarComLoteId: null,
        novoNome: null,
        linhas: [{ composicaoId: IDS_DO_CAMPO.linhaGarrotes, cabecas: 100 }],
      },
    ],
  },
};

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

function remessa(...eventos: ReadonlyArray<unknown>) {
  return { fazendaId: IDS_DO_CAMPO.fazenda, aparelhoId: 'celular-a', segredoDoAparelho: SEGREDO, eventos };
}

async function enviar(funcao: ReturnType<typeof definirRegistrarEventos>, corpo: unknown) {
  const { status, corpo: resposta } = await chamarFuncao(funcao, corpo);
  const lida = esquemaDaResposta.parse(resposta);
  assert.equal(status, 200);
  assert.ok(lida.ok);
  return lida.dados.resultados.map(({ situacao, repeticao, erro }) => [situacao, repeticao, erro?.codigo ?? null]);
}

const VISITA = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const LOCAL = { latitude: -15.5, longitude: -56.1, precisaoEmMetros: 5 };
const LANCAMENTOS_DA_VISITA = [
  {
    tipo: 'visita_aberta',
    payload: { visitaId: VISITA, objetivo: 'Visita', hora: '08:30', local: LOCAL, em: '2026-12-09T08:30:00-04:00' },
  },
  {
    tipo: 'roteiro_item',
    payload: {
      visitaId: VISITA,
      itemId: 'item-1',
      situacao: 'atencao',
      fotoRef: 'foto-1',
      em: '2026-12-09T09:00:00-04:00',
    },
  },
  {
    tipo: 'observacao',
    payload: { visitaId: VISITA, texto: 'Cocho precisa de reparo.', em: '2026-12-09T09:10:00-04:00' },
  },
  {
    tipo: 'odometro_inicial',
    payload: { visitaId: VISITA, km: 100, fotoRef: 'foto-2', em: '2026-12-09T08:35:00-04:00' },
  },
  {
    tipo: 'odometro_final',
    payload: { visitaId: VISITA, km: 180, fotoRef: 'foto-3', em: '2026-12-09T11:00:00-04:00' },
  },
  {
    tipo: 'visita_encerrada',
    payload: { visitaId: VISITA, local: LOCAL, em: '2026-12-09T11:05:00-04:00', tempoNaFazendaMinutos: 155 },
  },
] as const;

Deno.test('D-206 · D-209 · D-713 · registrar-eventos', async (t) => {
  await t.step('D-948 · o contrato aceita os lançamentos da visita', () => {
    const base = {
      id: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70',
      fazendaId: IDS_DO_CAMPO.fazenda,
      diaFato: '2026-12-09',
      registradoEm: '2026-12-09T10:00:00-04:00',
      payloadVersao: 3,
      regraVersao: '2',
      versoesConhecidas: {},
    };
    for (const caso of LANCAMENTOS_DA_VISITA) {
      assert.equal(esquemaDoLancamentoDoCampo.safeParse({ ...base, ...caso }).success, true);
    }
  });

  await t.step('reenviar a mesma remessa grava uma vez só', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz');
    const funcao = definirRegistrarEventos(servidor);
    const corpo = remessa(lancamentoDeTeste(DISTRIBUICAO));
    assert.deepEqual(await enviar(funcao, corpo), [['aceito', 'primeira_vez', null]]);
    assert.deepEqual(await enviar(funcao, corpo), [['aceito', 'ja_gravado', null]]);
    assert.equal(lancamentos.gravados().length, 1);
  });

  await t.step('D-967 · no mesmo retiro grava direto; entre retiros pede aprovação', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('vaqueiro');
    const resultados = await enviar(
      definirRegistrarEventos(servidor),
      remessa(lancamentoDeTeste(TRANSFERENCIA_NO_MESMO_RETIRO), lancamentoDeTeste(TRANSFERENCIA_ENTRE_RETIROS)),
    );
    assert.deepEqual(resultados, [
      ['aceito', 'primeira_vez', null],
      ['aguardando_aprovacao', 'primeira_vez', null],
    ]);
  });

  await t.step('um lançamento ruim não segura os outros da remessa', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('capataz');
    const bom = lancamentoDeTeste(DISTRIBUICAO);
    const deOutraFazenda = lancamentoDeTeste(DISTRIBUICAO, { fazendaId: FAZENDA_DE_OUTRA_CARTEIRA });
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa({ id: 'x' }, deOutraFazenda, bom));
    assert.deepEqual(resultados, [
      ['recusado', 'primeira_vez', 'lancamento_invalido'],
      ['recusado', 'primeira_vez', 'lancamento_de_outra_fazenda'],
      ['aceito', 'primeira_vez', null],
    ]);
  });

  await t.step('D-058 · o servidor confere o perfil de novo', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('vaqueiro');
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa(lancamentoDeTeste(DISTRIBUICAO)));
    assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'acao_fora_do_perfil']]);
    assert.equal(lancamentos.gravados().length, 0);
  });

  await t.step(
    'D-716 · com a distribuição desligada para o capataz, o servidor recusa com o motivo da exceção',
    async () => {
      const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz', [
        { permissao: 'lancar_cocho', estado: 'desliga' },
      ]);
      const resultados = await enviar(definirRegistrarEventos(servidor), remessa(lancamentoDeTeste(DISTRIBUICAO)));
      assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'acao_desligada_para_o_usuario']]);
      assert.equal(lancamentos.gravados().length, 0);
    },
  );

  await t.step('D-716 · sem a exceção, a mesma distribuição do capataz é aceita', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz');
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa(lancamentoDeTeste(DISTRIBUICAO)));
    assert.deepEqual(resultados, [['aceito', 'primeira_vez', null]]);
    assert.equal(lancamentos.gravados().length, 1);
  });

  await t.step('D-716 · ligar a distribuição para o vaqueiro libera o lançamento no servidor', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('vaqueiro', [{ permissao: 'lancar_cocho', estado: 'liga' }]);
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa(lancamentoDeTeste(DISTRIBUICAO)));
    assert.deepEqual(resultados, [['aceito', 'primeira_vez', null]]);
  });

  await t.step('D-053 · admin com a distribuição desligada tem o retroativo recusado', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('admin', [
      { permissao: 'lancar_cocho', estado: 'desliga' },
    ]);
    const resultados = await enviar(
      definirRegistrarEventos(servidor),
      remessa(lancamentoDeTeste(DISTRIBUICAO_RETROATIVA, { diaFato: '2026-12-01' })),
    );
    assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'acao_desligada_para_o_usuario']]);
    assert.equal(lancamentos.gravados().length, 0);
  });

  await t.step('D-053 · ligar a distribuição para o capataz não concede o retroativo', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('capataz', [{ permissao: 'lancar_cocho', estado: 'liga' }]);
    const resultados = await enviar(
      definirRegistrarEventos(servidor),
      remessa(lancamentoDeTeste(DISTRIBUICAO_RETROATIVA, { diaFato: '2026-12-01' })),
    );
    assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'acao_fora_do_perfil']]);
  });

  await t.step('ENG-093 · evento com o formato salvo da versão 2 é aceito e gravado na versão atual', async () => {
    const base = lancamentoDeTeste(DISTRIBUICAO);
    const antigo = {
      ...base,
      payloadVersao: 2,
      payload: {
        ...EXEMPLO_DA_DISTRIBUICAO_VERSAO_2.payload,
        cochoId: IDS_DO_CAMPO.cochoBuriti,
        loteId: IDS_DO_CAMPO.loteGarrotes,
        suplemento: IDS_DO_CAMPO.mineral,
      },
    };
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz');
    assert.deepEqual(await enviar(definirRegistrarEventos(servidor), remessa(antigo)), [
      ['aceito', 'primeira_vez', null],
    ]);
    const [gravado] = lancamentos.gravados();
    assert.ok(gravado !== undefined);
    assert.equal(gravado.lancamento.payloadVersao, 3);
    assert.equal(gravado.lancamento.tipo, 'distribuicao');
  });

  await t.step('ENG-093 · v2 com suplemento e suplementoId juntos é recusada sem gravar', async () => {
    const base = lancamentoDeTeste(DISTRIBUICAO);
    const misturado = {
      ...base,
      payloadVersao: 2,
      payload: {
        ...EXEMPLO_DA_DISTRIBUICAO_VERSAO_2.payload,
        cochoId: IDS_DO_CAMPO.cochoBuriti,
        loteId: IDS_DO_CAMPO.loteGarrotes,
        suplemento: IDS_DO_CAMPO.mineral,
        suplementoId: IDS_DO_CAMPO.mineral,
      },
    };
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz');
    assert.deepEqual(await enviar(definirRegistrarEventos(servidor), remessa(misturado)), [
      ['recusado', 'primeira_vez', 'lancamento_invalido'],
    ]);
    assert.equal(lancamentos.gravados().length, 0);
  });

  await t.step('ENG-093 · v1 com chave a mais é recusada sem gravar', async () => {
    const base = lancamentoDeTeste(DISTRIBUICAO);
    const comChaveAMais = {
      ...base,
      payloadVersao: 1,
      payload: { ...EXEMPLOS_POR_VERSAO[1].payload, modo: 'hoje' },
    };
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('capataz');
    assert.deepEqual(await enviar(definirRegistrarEventos(servidor), remessa(comChaveAMais)), [
      ['recusado', 'primeira_vez', 'lancamento_invalido'],
    ]);
    assert.equal(lancamentos.gravados().length, 0);
  });

  await t.step('ENG-093 · cada versão suportada tem esquema e exemplo salvo', () => {
    for (const versao of [1, 2, 3] as const) {
      const esquema = esquemaDoLancamentoNaVersao(versao);
      assert.ok(esquema !== undefined);
      assert.equal(esquema.safeParse(EXEMPLOS_POR_VERSAO[versao]).success, true);
      assert.equal(versaoDoPayload(EXEMPLOS_POR_VERSAO[versao]), versao);
    }
    const convertida = converterParaAVersaoAtual(EXEMPLOS_POR_VERSAO[1]);
    assert.ok(!('codigo' in convertida));
    assert.equal(convertida.payloadVersao, 3);
  });

  await t.step('ENG-093 · versão futura volta como payload_versao_desconhecida', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('capataz');
    const futuro = { ...lancamentoDeTeste(DISTRIBUICAO), payloadVersao: 4 };
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa(futuro));
    assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'payload_versao_desconhecida']]);
  });

  await t.step('defeito ao gravar fica para tentar de novo', async () => {
    const { servidor } = montarServidorDoCampoEmMemoria('capataz');
    const comDefeito = {
      ...servidor,
      registrarLancamentos: () => Promise.reject(new Error('banco fora')),
    };
    const resultados = await enviar(definirRegistrarEventos(comDefeito), remessa(lancamentoDeTeste(DISTRIBUICAO)));
    assert.deepEqual(resultados, [['nao_processado', 'primeira_vez', 'falha_no_servidor']]);
  });

  await t.step('ENG-103 · remessa sem eventos ou sem sessão é recusada', async () => {
    const funcao = definirRegistrarEventos(montarServidorDoCampoEmMemoria('capataz').servidor);
    assert.equal((await chamarFuncao(funcao, remessa())).status, 400);
    assert.equal((await chamarFuncao(funcao, remessa(lancamentoDeTeste(DISTRIBUICAO)), '')).status, 401);
  });

  await t.step('D-995 · o retroativo fora da janela vira recusa permanente com o motivo', async () => {
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('admin');
    const fora = lancamentoDeTeste(DISTRIBUICAO_RETROATIVA, { diaFato: '2026-10-01' });
    const resultados = await enviar(definirRegistrarEventos(servidor), remessa(fora));
    assert.deepEqual(resultados, [['recusado', 'primeira_vez', 'fora_da_janela_do_campo']]);
    assert.equal(lancamentos.gravados().length, 0);
  });
});

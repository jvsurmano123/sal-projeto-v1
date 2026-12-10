import { describe, expect, it } from 'vitest';
import { VERSAO_REGRA_DO_BALANCO_FORRAGEIRO, type UsuarioParaAutorizar } from '@central/dominio';
import { vedacaoDeTeste } from '@central/dominio/testes';
import {
  ANO_DO_PLANEJAMENTO,
  BOIS_DO_EXEMPLO_DA_SPEC,
  SO_O_PASTO_01,
  montarCenarioDoPlanejamentoForrageiro,
  valorDe,
  type CenarioDoPlanejamentoForrageiro,
} from '../../testes/cenarioDoPlanejamentoForrageiro.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA_EXEMPLO,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
  VAQUEIRO,
  idDoPasto,
  loteNoPasto,
} from '../../testes/fazendaExemplo.ts';

const CASAS = 6;
const OFERTA_DAS_AGUAS_DO_PASTO_01 = 13486.5;
const OFERTA_DA_SECA_DO_PASTO_01 = 19480.5;
const DIAS_LIVRES_NAS_AGUAS_COM_VEDACAO_DE_JAN_A_MAR = 61;
const DIAS_DAS_AGUAS_NO_CALENDARIO = 151;
const TONELADAS_DE_SILAGEM_DO_BF_05 = 8001 / 0.33 / 1000;

async function consultar(
  cenario: CenarioDoPlanejamentoForrageiro = {},
  usuario: UsuarioParaAutorizar = CONSULTOR_RESPONSAVEL,
) {
  return montarCenarioDoPlanejamentoForrageiro(cenario).consultarPlanejamentoForrageiro({
    usuario,
    fazenda: FAZENDA_EXEMPLO,
    ano: ANO_DO_PLANEJAMENTO,
  });
}

async function planejamentoDoExemploDaSpec(cenario: CenarioDoPlanejamentoForrageiro = {}) {
  return valorDe(await consultar({ pastagem: SO_O_PASTO_01, lotes: [BOIS_DO_EXEMPLO_DA_SPEC], ...cenario }));
}

describe('spec 0006 BF-01 a BF-06 · D-911 · D-106 · consultarPlanejamentoForrageiro: oferta, demanda, saldo e silagem por época', () => {
  it('BF-01 · oferta das águas do Pasto 01 é 13.486,5 kg MS', async () => {
    const { balanco } = await planejamentoDoExemploDaSpec();

    expect(balanco.aguas.ofertaEmKgMs).toBeCloseTo(OFERTA_DAS_AGUAS_DO_PASTO_01, CASAS);
  });

  it('BF-02 · oferta da seca do Pasto 01 é 19.480,5 kg MS', async () => {
    const { balanco } = await planejamentoDoExemploDaSpec();

    expect(balanco.seca.ofertaEmKgMs).toBeCloseTo(OFERTA_DA_SECA_DO_PASTO_01, CASAS);
  });

  it('BF-03 · BF-04 · demanda das águas com os bois saindo em abril pela curva sugerida do grupo Boi é 21.487,5 kg MS', async () => {
    const { balanco } = await planejamentoDoExemploDaSpec();

    expect(balanco.aguas.demandaEmKgMs).toBeCloseTo(21487.5, CASAS);
    expect(balanco.aguas.origem).toBe('pesagem');
  });

  it('BF-05 · saldo das águas de −8.001,0 kg MS vira 24,25 t de silagem e 0,61 ha', async () => {
    const { balanco } = await planejamentoDoExemploDaSpec();

    expect(balanco.aguas.saldoEmKgMs).toBeCloseTo(-8001, CASAS);
    expect(balanco.aguas.silagem?.toneladas).toBeCloseTo(TONELADAS_DE_SILAGEM_DO_BF_05, CASAS);
    expect(balanco.aguas.silagem?.hectares).toBeCloseTo(TONELADAS_DE_SILAGEM_DO_BF_05 / 40, CASAS);
  });

  it('BF-06 · na seca os bois já saíram: demanda 0, saldo +19.480,5 kg MS e sem silagem', async () => {
    const { balanco } = await planejamentoDoExemploDaSpec();

    expect(balanco.seca.demandaEmKgMs).toBe(0);
    expect(balanco.seca.saldoEmKgMs).toBeCloseTo(OFERTA_DA_SECA_DO_PASTO_01, CASAS);
    expect(balanco.seca.silagem).toBeNull();
  });

  it('F-01 · mostra os meses de cada época pelo mês de início das águas (novembro) e os dias de safra (150)', async () => {
    const { ano, epocas } = await planejamentoDoExemploDaSpec();

    expect(ano).toBe(ANO_DO_PLANEJAMENTO);
    expect(epocas).toEqual({
      aguas: { meses: [11, 12, 1, 2, 3], diasDaEpoca: 150 },
      seca: { meses: [4, 5, 6, 7, 8, 9, 10], diasDaEpoca: 215 },
    });
  });

  it('F-01 · o mês de início das águas ajustado na fazenda muda os meses das épocas', async () => {
    const { epocas } = await planejamentoDoExemploDaSpec({
      ajusteDaFazenda: { justificativa: 'Chuvas começam em outubro na região', valores: { mesDeInicioDasAguas: 10 } },
    });

    expect(epocas.aguas.meses).toEqual([10, 11, 12, 1, 2]);
  });
});

describe('spec 0006 BF-07 · D-917 · consultarPlanejamentoForrageiro: pasto vedado sai da oferta nos dias da vedação', () => {
  it('Pasto 01 vedado de 01/01 a 31/03 oferece nas águas só os 61 de 151 dias livres', async () => {
    const { balanco } = await planejamentoDoExemploDaSpec({
      pastagem: {
        ...SO_O_PASTO_01,
        vedacoes: [{ pastoId: idDoPasto(1), vedacao: vedacaoDeTeste('2026-01-01', '2026-03-31') }],
      },
    });

    expect(balanco.aguas.ofertaEmKgMs).toBeCloseTo(
      (OFERTA_DAS_AGUAS_DO_PASTO_01 * DIAS_LIVRES_NAS_AGUAS_COM_VEDACAO_DE_JAN_A_MAR) / DIAS_DAS_AGUAS_NO_CALENDARIO,
      CASAS,
    );
    expect(balanco.seca.ofertaEmKgMs).toBeCloseTo(OFERTA_DA_SECA_DO_PASTO_01, CASAS);
  });
});

describe('spec 0006 F-04 · D-140 · consultarPlanejamentoForrageiro: premissas por lote', () => {
  it('sem rascunho, sugere a curva pelo grupo da categoria de cada lote da Fazenda Exemplo', async () => {
    const { premissas } = valorDe(await consultar());

    expect(premissas).toEqual([
      { loteId: 'lote-garrotes-a', curva: { grupo: 'Garrote', pesoDeVendaEmQuilos: 300 } },
      { loteId: 'lote-garrotes-b', curva: { grupo: 'Garrote', pesoDeVendaEmQuilos: 300 } },
      { loteId: 'lote-bezerros', curva: { grupo: 'Bezerro', pesoDeVendaEmQuilos: 420 } },
      { loteId: 'lote-bezerras', curva: { grupo: 'Bezerro', pesoDeVendaEmQuilos: 420 } },
      { loteId: 'lote-novilhas', curva: null },
      { loteId: 'lote-garrotes-c', curva: { grupo: 'Garrote', pesoDeVendaEmQuilos: 300 } },
      { loteId: 'lote-bois', curva: { grupo: 'Boi', pesoDeVendaEmQuilos: 525 } },
    ]);
  });

  it('lote sem pesagem entra com o peso de referência da categoria e a época fica "≈ estimado"', async () => {
    const { balanco } = await planejamentoDoExemploDaSpec({
      lotes: [loteNoPasto({ loteId: 'lote-sem-pesagem', pasto: 1, categoria: 'boi_terminacao', cabecas: 20 })],
    });

    expect(balanco.aguas.origem).toBe('estimado');
    expect(balanco.aguas.demandaEmKgMs).toBeGreaterThan(0);
  });

  it('cabeças com categoria a revisar ficam fora da demanda, com aviso, sem derrubar a consulta', async () => {
    const { balanco, avisos } = await planejamentoDoExemploDaSpec({
      lotes: [
        BOIS_DO_EXEMPLO_DA_SPEC,
        loteNoPasto({ loteId: 'lote-a-revisar', pasto: 1, categoria: 'a_revisar', cabecas: 15, quilos: 380 }),
      ],
    });

    expect(balanco.aguas.demandaEmKgMs).toBeCloseTo(21487.5, CASAS);
    expect(avisos).toContainEqual({ codigo: 'categoria_a_revisar', loteId: 'lote-a-revisar', cabecas: 15 });
  });
});

describe('D-844 · consultarPlanejamentoForrageiro, como a lotação da issue 336: pasto sem parâmetros fica a revisar sem derrubar a consulta', () => {
  it('Pasto 02 sem parâmetros sai da oferta, conta como a revisar e gera aviso com as cabeças nele', async () => {
    const pasto02 = PASTAGEM_DA_FAZENDA_EXEMPLO.pastos.filter(({ pastoId }) => pastoId === idDoPasto(2));
    const lotes = [
      BOIS_DO_EXEMPLO_DA_SPEC,
      loteNoPasto({ loteId: 'lote-no-pasto-02', pasto: 2, categoria: 'vaca_com_cria', cabecas: 30, quilos: 450 }),
    ];

    const planejamento = await planejamentoDoExemploDaSpec({
      pastagem: { ...SO_O_PASTO_01, pastos: [...SO_O_PASTO_01.pastos, ...pasto02] },
      lotes,
    });

    expect(planejamento.balanco.aguas.ofertaEmKgMs).toBeCloseTo(OFERTA_DAS_AGUAS_DO_PASTO_01, CASAS);
    expect(planejamento.pastosSemParametros).toBe(1);
    expect(planejamento.avisos).toContainEqual({ codigo: 'pasto_sem_parametros', pastoId: idDoPasto(2), cabecas: 30 });
  });

  it('fazenda sem nenhum pasto com parâmetros não tem calendário e devolve o motivo', async () => {
    const resultado = await consultar({ pastagem: { ...SO_O_PASTO_01, parametros: [] } });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'fazenda_sem_pasto_com_parametros' } });
  });

  it('forrageira fora do padrão continua sendo erro, como na lotação', async () => {
    const parametros = SO_O_PASTO_01.parametros.map((parametro) => ({ ...parametro, forrageiraId: 'forrageira-nova' }));

    const resultado = await consultar({ pastagem: { ...SO_O_PASTO_01, parametros } });

    expect(resultado).toEqual({
      ok: false,
      erro: { codigo: 'forrageira_fora_do_padrao', pastoId: idDoPasto(1), forrageiraId: 'forrageira-nova' },
    });
  });

  it('ano fora do calendário é recusado', async () => {
    const resultado = await montarCenarioDoPlanejamentoForrageiro().consultarPlanejamentoForrageiro({
      usuario: CONSULTOR_RESPONSAVEL,
      fazenda: FAZENDA_EXEMPLO,
      ano: 20260,
    });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'ano_do_planejamento_invalido', informado: 20260 } });
  });
});

describe('D-350 · D-722 · consultarPlanejamentoForrageiro: fazenda inteira e versões usadas', () => {
  it('D-350 · o balanço é só da fazenda inteira, sem detalhe por retiro nem por pasto', async () => {
    const planejamento = valorDe(await consultar());

    expect(Object.keys(planejamento).sort()).toEqual([
      'ano',
      'avisos',
      'balanco',
      'balancoMensal',
      'cargaSuporteMensal',
      'curvasDeGanho',
      'epocas',
      'lotes',
      'pastos',
      'pastosSemParametros',
      'premissas',
      'premissasDaFazenda',
      'versoesUsadas',
    ]);
    expect(Object.keys(planejamento.pastos).sort()).toEqual(['comVedacao', 'naConta', 'total']);
    expect(Object.keys(planejamento.balanco).sort()).toEqual(['aguas', 'seca']);
    expect(planejamento.balancoMensal).toHaveLength(12);
  });

  it('D-722 · guarda as versões dos padrões (forrageiras, parâmetros de manejo, categorias) e da regra do balanço', async () => {
    const { versoesUsadas } = valorDe(await consultar());

    expect(versoesUsadas).toEqual({
      padroes: [
        { tipo: 'forrageiras', numero: 4 },
        { tipo: 'parametros_manejo', numero: 2 },
        { tipo: 'categorias', numero: 1 },
      ],
      regra: VERSAO_REGRA_DO_BALANCO_FORRAGEIRO,
    });
  });
});

describe('D-352 · consultarPlanejamentoForrageiro: o balanço vivo é só do consultor da fazenda', () => {
  it.each([
    ['consultor responsável', CONSULTOR_RESPONSAVEL],
    ['consultor secundário', CONSULTOR_SECUNDARIO],
  ])('%s consulta o balanço vivo', async (_papel, usuario) => {
    expect((await consultar({}, usuario)).ok).toBe(true);
  });

  const DONO_DO_CLIENTE: UsuarioParaAutorizar = {
    id: 'usuario-dono-do-cliente',
    vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA_EXEMPLO.id }],
    equipeMaxima: [],
  };
  const GESTOR_DA_REGIAO: UsuarioParaAutorizar = {
    id: 'usuario-gestor-da-regiao',
    vinculos: [{ papel: 'gestor_regiao', fazendaId: FAZENDA_EXEMPLO.id }],
    equipeMaxima: ['gestor'],
  };

  it.each([
    ['dono do cliente (só vê a versão entregue)', DONO_DO_CLIENTE],
    ['vaqueiro', VAQUEIRO],
    ['gestor da região', GESTOR_DA_REGIAO],
  ])('%s não vê o balanço vivo', async (_papel, usuario) => {
    expect(await consultar({}, usuario)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'editar_planejamento_forrageiro', fazendaId: FAZENDA_EXEMPLO.id },
    });
  });

  it('consultor de outra fazenda não tem vínculo', async () => {
    const resultado = await consultar({}, CONSULTOR_DE_OUTRA_FAZENDA);

    expect(resultado.ok || resultado.erro.codigo).toBe('sem_vinculo_com_a_fazenda');
  });
});

describe('T-234 · D-043 · D-140 · consultarPlanejamentoForrageiro: o que a tela mostra de cada lote', () => {
  it('mostra nome, cabeças, peso de hoje e o mês em que o lote chega ao peso de venda e sai da conta', async () => {
    const { lotes } = await planejamentoDoExemploDaSpec();

    const [bois] = lotes;
    expect(bois?.nome).toBe(BOIS_DO_EXEMPLO_DA_SPEC.nome);
    expect(bois?.cabecas).toBe(20);
    expect(bois?.pesoHoje?.quilos).toBeCloseTo(450, CASAS);
    expect(bois?.pesoHoje?.origem).toBe('pesagem');
    expect(bois?.saida).toMatchObject({ situacao: 'sai', mes: 4, ano: ANO_DO_PLANEJAMENTO + 1 });
  });

  it('lote sem curva fica com o peso de referência e não sai da conta', async () => {
    const { lotes } = valorDe(await consultar());

    expect(lotes.find(({ loteId }) => loteId === 'lote-novilhas')?.saida).toEqual({ situacao: 'sem_curva' });
  });

  it('lote sem pesagem mostra o peso de hoje como estimado (≈)', async () => {
    const { lotes } = await planejamentoDoExemploDaSpec({
      lotes: [loteNoPasto({ loteId: 'lote-sem-pesagem', pasto: 1, categoria: 'boi_terminacao', cabecas: 20 })],
    });

    expect(lotes[0]?.pesoHoje?.origem).toBe('estimado');
  });

  it('lista as curvas de ganho do padrão vigente para a escolha do grupo', async () => {
    const { curvasDeGanho } = await planejamentoDoExemploDaSpec();

    expect(curvasDeGanho.map(({ grupo, pesoDeSaidaEmQuilos }) => [grupo, pesoDeSaidaEmQuilos])).toEqual([
      ['Boi', 525],
      ['Garrote', 300],
      ['Bezerro', 420],
    ]);
  });
});

describe('T-234 · D-915 · consultarPlanejamentoForrageiro: premissas da fazenda com a origem do valor', () => {
  it('sem ajuste da fazenda, oferta de forragem e consumo vêm do padrão Máxima', async () => {
    const { premissasDaFazenda } = await planejamentoDoExemploDaSpec();

    expect(premissasDaFazenda.ofertaDeForragemNasAguas).toEqual({ valor: 0.05, origem: 'padrao_maxima' });
    expect(premissasDaFazenda.ofertaDeForragemNaSeca).toEqual({ valor: 0.05, origem: 'padrao_maxima' });
    expect(premissasDaFazenda.consumoDoPesoVivo).toEqual({ valor: 0.025, origem: 'padrao_maxima' });
    expect(premissasDaFazenda.justificativaDoAjuste).toBeNull();
  });

  it('com ajuste da fazenda, o campo ajustado mostra o valor e a origem "ajuste da fazenda" com a justificativa', async () => {
    const { premissasDaFazenda } = await planejamentoDoExemploDaSpec({
      ajusteDaFazenda: { justificativa: 'Gado mais pesado na recria', valores: { consumoDoPesoVivo: 0.03 } },
    });

    expect(premissasDaFazenda.consumoDoPesoVivo).toEqual({ valor: 0.03, origem: 'ajuste_da_fazenda' });
    expect(premissasDaFazenda.ofertaDeForragemNasAguas.origem).toBe('padrao_maxima');
    expect(premissasDaFazenda.justificativaDoAjuste).toBe('Gado mais pesado na recria');
  });

  it('conta os pastos que entram na conta, o total e os que têm vedação', async () => {
    const { pastos } = await planejamentoDoExemploDaSpec({
      pastagem: {
        ...SO_O_PASTO_01,
        vedacoes: [{ pastoId: idDoPasto(1), vedacao: vedacaoDeTeste('2026-01-01', '2026-03-31') }],
      },
    });

    expect(pastos).toEqual({ naConta: 1, total: 1, comVedacao: 1 });
  });
});

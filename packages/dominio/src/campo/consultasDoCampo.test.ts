import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { agregadosDoLancamento, versoesConhecidas } from './agregadosDoLancamento.ts';
import { anotarNoHistorico, aplicarLancamento } from './aplicarLancamento.ts';
import { idDerivado } from './apoio.ts';
import { chuvaDoMes, comentariosDaAcao, sanitarioDoMes } from './consultasDaRotina.ts';
import { efeitosDoLancamento } from './efeitosDoLancamento.ts';
import { rotaDoCampo, sugestoesDeCategoria } from './rotaDoCampo.ts';

const DISTRIBUICAO = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
} as const;

describe('D-082 · D-083 · rota do dia com a instrução em sacos', () => {
  it('100 garrotes × 100 g × 1 dia em sacos de 25 kg = 1 saco', () => {
    expect(rotaDoCampo(pacoteDoCampoDeTeste(), I.retiroNorte, HOJE_NO_CAMPO)[0]).toMatchObject({
      instrucao: { tipo: 'sacos', sacos: 1, quilos: 10, dias: 1, gCabDia: 100 },
      cabecas: 100,
      lancamentoId: null,
    });
  });

  it('soma os dias desde a última distribuição e marca a parada lançada hoje', () => {
    const ontem = lancamentoDeTeste(DISTRIBUICAO, { diaFato: '2026-11-27' });
    const hoje = lancamentoDeTeste(DISTRIBUICAO);
    const registro = { autorId: I.usuario, situacao: 'aceito' } as const;
    const pacote = anotarNoHistorico(anotarNoHistorico(pacoteDoCampoDeTeste(), ontem, registro), hoje, registro);
    expect(rotaDoCampo(pacote, I.retiroNorte, HOJE_NO_CAMPO)[0]).toMatchObject({
      instrucao: { sacos: 3, dias: 6, gCabDia: 100 },
      lancamentoId: hoje.id,
      sacosLancados: 5,
    });
  });

  it('cocho com dois lotes: lançar um lote não marca o outro como feito', () => {
    const cochosDosLotes = [
      { loteId: I.loteGarrotes, cochoId: I.cochoBuriti, suplementoId: I.mineral, categorias: [I.garrote] },
      { loteId: I.loteVacas, cochoId: I.cochoBuriti, suplementoId: I.mineral, categorias: [] },
    ];
    const hoje = lancamentoDeTeste(DISTRIBUICAO);
    const pacote = anotarNoHistorico(pacoteDoCampoDeTeste({ cochosDosLotes }), hoje, {
      autorId: I.usuario,
      situacao: 'aceito',
    });
    const paradas = rotaDoCampo(pacote, I.retiroNorte, HOJE_NO_CAMPO);
    expect(paradas.map(({ lote, lancamentoId }) => [lote.id, lancamentoId])).toEqual([
      [I.loteGarrotes, hoje.id],
      [I.loteVacas, null],
    ]);
  });

  it('D-083 · sem célula no PAN é "sem plano" e sem peso do saco é avisado', () => {
    expect(rotaDoCampo(pacoteDoCampoDeTeste({ pan: [] }), I.retiroNorte, HOJE_NO_CAMPO)[0]?.instrucao).toEqual({
      tipo: 'sem_plano',
    });
    const suplementos = [{ id: I.mineral, nome: 'Sal', tipo: 'mineral', pesoDoSacoKg: null, sacos: 1 }];
    expect(rotaDoCampo(pacoteDoCampoDeTeste({ suplementos }), I.retiroNorte, HOJE_NO_CAMPO)[0]?.instrucao).toEqual({
      tipo: 'sem_peso_do_saco',
    });
    expect(rotaDoCampo(pacoteDoCampoDeTeste(), I.retiroSul, HOJE_NO_CAMPO)).toEqual([]);
  });
});

describe('D-206 · D-713 · agregados e versões conhecidas', () => {
  it('a distribuição leva lote e suplemento com a versão do aparelho', () => {
    expect(versoesConhecidas(pacoteDoCampoDeTeste(), DISTRIBUICAO)).toEqual({
      [`lote:${I.loteGarrotes}`]: 4,
      [`suplemento:${I.mineral}`]: 0,
    });
  });

  it('a transferência leva os dois pastos e o lote que recebe', () => {
    const destinos = [{ pastoId: I.pastoSul, juntarComLoteId: I.loteSul, novoNome: null, linhas: [] }];
    expect(
      agregadosDoLancamento(pacoteDoCampoDeTeste(), {
        tipo: 'transferencia',
        payload: { loteId: I.loteGarrotes, destinos },
      }),
    ).toEqual([`lote:${I.loteGarrotes}`, `lote:${I.loteSul}`, `pasto:${I.pastoBuriti}`, `pasto:${I.pastoSul}`]);
  });

  it('a chuva leva o retiro e o comentário não disputa nada', () => {
    const pacote = pacoteDoCampoDeTeste();
    expect(
      agregadosDoLancamento(pacote, { tipo: 'chuva', payload: { retiroId: I.retiroNorte, leituras: [] } }),
    ).toEqual([`retiro:${I.retiroNorte}`]);
    expect(agregadosDoLancamento(pacote, { tipo: 'acao_comentada', payload: { acaoId: I.acao, texto: 'x' } })).toEqual(
      [],
    );
  });
});

describe('D-707 · efeitos gravados pelo servidor são a diferença das fotos', () => {
  it('a distribuição muda só sacos e camadas', () => {
    const antes = pacoteDoCampoDeTeste();
    const lancamento = lancamentoDeTeste(DISTRIBUICAO);
    const depois = aplicarLancamento(antes, lancamento, HOJE_NO_CAMPO);
    if (!depois.ok) throw new Error(depois.erro.codigo);
    expect(efeitosDoLancamento(antes, depois.valor, lancamento)).toMatchObject({
      lotes: [],
      composicoes: [],
      insumos: [],
      suplementos: [{ id: I.mineral, sacos: 7 }],
      camadas: [{ sacosRestantes: 0 }, { sacosRestantes: 7 }],
    });
  });

  it('D-870 · a entrada leva os quilos para o preço pendente', () => {
    const antes = pacoteDoCampoDeTeste();
    const lancamento = lancamentoDeTeste({
      tipo: 'estoque_entrada',
      payload: { insumoId: I.nucleo, embalagemId: I.saco25, embalagens: 2, observacao: null },
    });
    const depois = aplicarLancamento(antes, lancamento, HOJE_NO_CAMPO);
    if (!depois.ok) throw new Error(depois.erro.codigo);
    expect(efeitosDoLancamento(antes, depois.valor, lancamento).entradasSemPreco).toEqual([
      { insumoId: I.nucleo, quilos: 50 },
    ]);
  });

  it('o id derivado é fixo para o mesmo evento', () => {
    expect(idDerivado('01900000-0000-7000-8000-00000000ffff', 1)).toBe('01900000-0000-7000-8000-000000000000');
    expect(idDerivado('01900000-0000-7000-8000-000000000001', 2)).toBe('01900000-0000-7000-8000-000000000003');
  });
});

describe('D-354 · D-829 · D-070 · consultas da rotina', () => {
  it('o sanitário do mês mostra só lotes com a categoria', () => {
    expect(
      sanitarioDoMes(pacoteDoCampoDeTeste(), HOJE_NO_CAMPO).map(({ lote, faltam, situacao }) => [
        lote.id,
        faltam,
        situacao,
      ]),
    ).toEqual([
      [I.loteGarrotes, 100, 'a_fazer'],
      [I.loteSul, 50, 'a_fazer'],
    ]);
    expect(sanitarioDoMes(pacoteDoCampoDeTeste(), '2027-01-02')[0]?.situacao).toBe('atrasada');
  });

  it('soma a chuva do mês por pluviômetro e ignora a rejeitada', () => {
    const chuva = (milimetros: number, diaFato: string) =>
      lancamentoDeTeste(
        {
          tipo: 'chuva',
          payload: { retiroId: I.retiroNorte, leituras: [{ pluviometroId: I.pluviometro, milimetros }] },
        },
        { diaFato },
      );
    let pacote = pacoteDoCampoDeTeste();
    pacote = anotarNoHistorico(pacote, chuva(10, '2026-12-01'), { autorId: I.usuario, situacao: 'aceito' });
    pacote = anotarNoHistorico(pacote, chuva(99, '2026-12-01'), { autorId: I.usuario, situacao: 'rejeitado' });
    pacote = anotarNoHistorico(pacote, chuva(50, '2026-11-30'), { autorId: I.usuario, situacao: 'aceito' });
    expect(chuvaDoMes(pacote, I.pluviometro, HOJE_NO_CAMPO)).toBe(10);
    expect(comentariosDaAcao(pacote, I.acao)).toEqual([]);
  });

  it('sugere boi magro para o garrote que passou dos 24 meses', () => {
    expect(sugestoesDeCategoria(pacoteDoCampoDeTeste(), HOJE_NO_CAMPO)).toEqual([]);
    expect(sugestoesDeCategoria(pacoteDoCampoDeTeste(), '2027-06-10')[0]).toMatchObject({
      deId: I.garrote,
      paraId: I.boiMagro,
      idadeEmMeses: 24,
    });
  });
});

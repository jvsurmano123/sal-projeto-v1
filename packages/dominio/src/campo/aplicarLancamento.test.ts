import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { aplicarEAnotar, aplicarLancamento } from './aplicarLancamento.ts';
import { cabecasDoLote } from './apoio.ts';
import type { EnvelopeDoLancamento, FatoDoCampo, PayloadsDoCampo } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';

const DISTRIBUICAO: PayloadsDoCampo['distribuicao'] = {
  cochoId: I.cochoBuriti,
  loteId: I.loteGarrotes,
  suplementoId: I.mineral,
  sacos: 6,
  instrucaoSacos: 1,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

function aplicar(fato: FatoDoCampo, mudancas: Partial<EnvelopeDoLancamento> = {}, pacote = pacoteDoCampoDeTeste()) {
  return aplicarLancamento(pacote, lancamentoDeTeste(fato, mudancas), HOJE_NO_CAMPO);
}

function depois(fato: FatoDoCampo, pacote?: PacoteDoCampo): PacoteDoCampo {
  const aplicado = aplicar(fato, {}, pacote);
  if (!aplicado.ok) throw new Error(aplicado.erro.codigo);
  return aplicado.valor;
}

function erro(fato: FatoDoCampo, mudancas: Partial<EnvelopeDoLancamento> = {}) {
  const aplicado = aplicar(fato, mudancas);
  return aplicado.ok ? 'aceito' : aplicado.erro.codigo;
}

function lote(pacote: PacoteDoCampo, id: string) {
  const achado = pacote.lotes.find((atual) => atual.id === id);
  if (achado === undefined) throw new Error('lote_ausente');
  return achado;
}

const quilos = (pacote: PacoteDoCampo, id: string) => pacote.insumos.find((insumo) => insumo.id === id)?.quilos;

describe('D-309 · D-306 · distribuição no campo', () => {
  it('consome os sacos prontos da camada mais antiga para a mais nova', () => {
    const pacote = depois({ tipo: 'distribuicao', payload: DISTRIBUICAO });
    expect(pacote.camadas.map(({ sacosRestantes }) => sacosRestantes)).toEqual([0, 6]);
    expect(pacote.suplementos[0]?.sacos).toBe(6);
  });

  it.each([
    [{ sacos: 13 }, 'produto_pronto_insuficiente'],
    [{ sacos: 1.5 }, 'sacos_invalidos'],
    [{ sacos: 0 }, 'sacos_invalidos'],
    [{ suplementoId: I.semPeso }, 'sem_peso_do_saco'],
    [{ cochoId: 'x' }, 'cocho_nao_encontrado'],
    [{ loteId: 'x' }, 'lote_nao_encontrado'],
    [{ modo: 'retroativo' as const }, 'retroativo_sem_dia_passado'],
    [
      { detalhes: { ...DISTRIBUICAO.detalhes, reservatorio: { sacosAntes: -1, sacosColocados: 2 } } },
      'sacos_invalidos',
    ],
  ])('recusa %j com %s', (mudanca, codigo) => {
    expect(erro({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO, ...mudanca } })).toBe(codigo);
  });

  it('D-710 · dia futuro e dia passado sem modo correção são recusados', () => {
    expect(erro({ tipo: 'distribuicao', payload: DISTRIBUICAO }, { diaFato: '2026-12-04' })).toBe('dia_no_futuro');
    expect(erro({ tipo: 'distribuicao', payload: DISTRIBUICAO }, { diaFato: '2026-12-01' })).toBe('dia_fora_de_hoje');
    const payload = { ...DISTRIBUICAO, modo: 'retroativo' as const };
    expect(erro({ tipo: 'distribuicao', payload }, { diaFato: '2026-12-01' })).toBe('aceito');
    expect(erro({ tipo: 'distribuicao', payload }, { diaFato: '01/12/2026' })).toBe('dia_invalido');
  });
});

describe('D-308 · D-323 · D-326 · D-890 · estoque no campo', () => {
  const batida = { suplementoId: I.mineral, formulaVersaoId: I.formulaV2, sacos: 10, extras: [], observacao: null };

  it('a batida baixa os ingredientes da fórmula vigente e cria a camada de sacos prontos', () => {
    const pacote = depois({ tipo: 'batida', payload: batida });
    expect([quilos(pacote, I.nucleo), quilos(pacote, I.sal)]).toEqual([100, 150]);
    expect(pacote.suplementos[0]?.sacos).toBe(22);
    expect(pacote.camadas.at(-1)).toMatchObject({
      sacosProduzidos: 10,
      sacosRestantes: 10,
      formulaVersaoId: I.formulaV2,
    });
  });

  it.each([
    [{ formulaVersaoId: I.formulaV1 }, 'formula_nao_vigente'],
    [{ sacos: 30 }, 'saldo_insuficiente'],
    [{ extras: [{ insumoId: I.vermifugo, quilos: 3 }] }, 'saldo_insuficiente'],
    [{ sacos: 0 }, 'sacos_invalidos'],
  ])('a batida com %j é recusada com %s', (mudanca, codigo) => {
    expect(erro({ tipo: 'batida', payload: { ...batida, ...mudanca } })).toBe(codigo);
  });

  it('a entrada converte a embalagem em quilos', () => {
    const payload = { insumoId: I.nucleo, embalagemId: I.saco25, embalagens: 4, observacao: null };
    expect(quilos(depois({ tipo: 'estoque_entrada', payload }), I.nucleo)).toBe(300);
    expect(erro({ tipo: 'estoque_entrada', payload: { ...payload, insumoId: I.sal } })).toBe(
      'embalagem_nao_encontrada',
    );
    expect(erro({ tipo: 'estoque_entrada', payload: { ...payload, embalagens: 0 } })).toBe('quantidade_invalida');
  });

  it('a baixa exige motivo escrito e saldo', () => {
    const itens = [{ insumoId: I.sal, quilos: 50 }];
    expect(quilos(depois({ tipo: 'estoque_baixa', payload: { itens, motivo: 'Molhou' } }), I.sal)).toBe(250);
    expect(erro({ tipo: 'estoque_baixa', payload: { itens, motivo: ' ' } })).toBe('motivo_obrigatorio');
    expect(erro({ tipo: 'estoque_baixa', payload: { itens: [], motivo: 'x' } })).toBe('sem_itens');
  });

  it('o ajuste aplica a diferença da contagem sobre o saldo do momento', () => {
    const payload = { insumoId: I.sal, quilosContados: 280, saldoNaContagem: 310, motivo: 'Contagem' };
    expect(quilos(depois({ tipo: 'estoque_ajuste', payload }), I.sal)).toBe(270);
  });
});

describe('D-333 · D-334 · D-071 · D-070 · rebanho no campo', () => {
  it('o nascimento soma bezerros ao pé com a era do mês', () => {
    const pacote = depois({
      tipo: 'nascimento',
      payload: {
        loteId: I.loteVacas,
        linhas: [{ sexo: 'femea', racaId: I.nelore, racaFazendaId: null, cabecas: 3 }],
        observacao: null,
      },
    });
    expect(lote(pacote, I.loteVacas).composicao.at(-1)).toMatchObject({
      categoriaId: I.bezerra,
      era: '2026-12-01',
      cabecas: 3,
    });
  });

  it('a morte tira da linha, exige descrição na causa Outra e não passa do lote', () => {
    const payload = {
      loteId: I.loteGarrotes,
      composicaoId: I.linhaGarrotes,
      cabecas: 2,
      causaId: I.raiva,
      descricao: null,
      observacao: null,
    };
    expect(cabecasDoLote(lote(depois({ tipo: 'morte', payload }), I.loteGarrotes))).toBe(98);
    expect(erro({ tipo: 'morte', payload: { ...payload, causaId: I.outraCausa } })).toBe('descricao_obrigatoria');
    expect(erro({ tipo: 'morte', payload: { ...payload, cabecas: 101 } })).toBe('cabecas_acima_do_lote');
  });

  it('D-872 · a pesagem guarda o peso medido e recusa amostra maior que a linha', () => {
    const linhas = [{ composicaoId: I.linhaGarrotes, pesoMedioKg: 312, animaisPesados: 10 }];
    const pacote = depois({ tipo: 'pesagem', payload: { loteId: I.loteGarrotes, linhas } });
    expect(lote(pacote, I.loteGarrotes).composicao[0]).toMatchObject({ pesoMedioKg: 312, pesoDia: HOJE_NO_CAMPO });
    const demais = [{ composicaoId: I.linhaGarrotes, pesoMedioKg: 312, animaisPesados: 101 }];
    expect(erro({ tipo: 'pesagem', payload: { loteId: I.loteGarrotes, linhas: demais } })).toBe(
      'cabecas_acima_do_lote',
    );
  });

  it('a mudança de categoria troca parte da linha e recusa sexo diferente', () => {
    const linhas = [{ composicaoId: I.linhaGarrotes, cabecas: 40, categoriaParaId: I.boiMagro }];
    const pacote = depois({ tipo: 'mudanca_categoria', payload: { loteId: I.loteGarrotes, linhas } });
    expect(lote(pacote, I.loteGarrotes).composicao.map(({ cabecas }) => cabecas)).toEqual([60, 40]);
    const paraVaca = [{ composicaoId: I.linhaGarrotes, cabecas: 1, categoriaParaId: I.vaca }];
    expect(erro({ tipo: 'mudanca_categoria', payload: { loteId: I.loteGarrotes, linhas: paraVaca } })).toBe(
      'sexo_nao_confere',
    );
  });

  it('D-072 · a desmama leva todo o lote para outro e encerra a origem vazia', () => {
    const linhas = [{ composicaoId: I.linhaGarrotes, cabecas: 100, categoriaParaId: I.garrote }];
    const pacote = depois({ tipo: 'desmama', payload: { loteId: I.loteGarrotes, loteDestinoId: I.loteSul, linhas } });
    expect(lote(pacote, I.loteGarrotes).ativo).toBe(false);
    expect(lote(pacote, I.loteSul).composicao).toMatchObject([{ cabecas: 150, pesoMedioKg: null }]);
  });

  it('T-546 · a desmama com lote novo cria o lote no mesmo pasto da origem', () => {
    const linhas = [{ composicaoId: I.linhaGarrotes, cabecas: 100, categoriaParaId: I.garrote }];
    const pacote = depois({
      tipo: 'desmama',
      payload: { loteId: I.loteGarrotes, loteDestinoId: null, novoNome: 'Desmama 4', linhas },
    });
    const criado = pacote.lotes.find(({ nome }) => nome === 'Desmama 4');
    expect(criado).toMatchObject({ pastoId: I.pastoBuriti, ativo: true, composicao: [{ cabecas: 100 }] });
    expect(lote(pacote, I.loteGarrotes).ativo).toBe(false);
  });

  it('D-073 · D-074 · venda e abate tiram; a compra cria lote novo', () => {
    const linhas = [{ composicaoId: I.linhaGarrotes, cabecas: 30 }];
    expect(
      cabecasDoLote(
        lote(
          depois({ tipo: 'venda', payload: { loteId: I.loteGarrotes, linhas, pesoVivoKg: null, gta: null } }),
          I.loteGarrotes,
        ),
      ),
    ).toBe(70);
    expect(
      erro({
        tipo: 'abate',
        payload: { loteId: I.loteGarrotes, linhas, pesoVivoKg: 500, pesoCarcacaKg: 600, gta: null },
      }),
    ).toBe('peso_invalido');
    const compra = depois({
      tipo: 'compra',
      payload: {
        loteId: null,
        novoNome: 'Comprados',
        pastoId: I.pastoIpe,
        linhas: [
          {
            categoriaId: I.garrote,
            sexo: 'macho',
            era: '2025-07-01',
            racaId: null,
            racaFazendaId: null,
            cabecas: 20,
            pesoMedioKg: 220,
          },
        ],
        gta: '123',
      },
    });
    expect(compra.lotes.at(-1)).toMatchObject({ nome: 'Comprados', pastoId: I.pastoIpe, codigo: null });
  });
});

describe('D-330 · D-332 · transferência no campo', () => {
  const linhas = (cabecas: number) => [{ composicaoId: I.linhaGarrotes, cabecas }];

  it('o lote inteiro só muda de pasto', () => {
    const destinos = [{ pastoId: I.pastoIpe, juntarComLoteId: null, novoNome: null, linhas: linhas(100) }];
    const pacote = depois({ tipo: 'transferencia', payload: { loteId: I.loteGarrotes, destinos } });
    expect(lote(pacote, I.loteGarrotes)).toMatchObject({ pastoId: I.pastoIpe, ativo: true });
  });

  it('a parcial divide o lote e juntar soma no lote do destino', () => {
    const destinos = [
      { pastoId: I.pastoIpe, juntarComLoteId: null, novoNome: 'Garrotes 2', linhas: linhas(60) },
      { pastoId: I.pastoSul, juntarComLoteId: I.loteSul, novoNome: null, linhas: linhas(40) },
    ];
    const pacote = depois({ tipo: 'transferencia', payload: { loteId: I.loteGarrotes, destinos } });
    expect(lote(pacote, I.loteGarrotes).ativo).toBe(false);
    expect(cabecasDoLote(lote(pacote, I.loteSul))).toBe(90);
    expect(pacote.lotes.reduce((soma, atual) => soma + cabecasDoLote(atual), 0)).toBe(230);
  });

  it.each([
    [[{ pastoId: I.pastoBuriti, juntarComLoteId: null, novoNome: 'X', linhas: linhas(10) }], 'destino_invalido'],
    [[{ pastoId: I.pastoIpe, juntarComLoteId: null, novoNome: null, linhas: linhas(10) }], 'nome_obrigatorio'],
    [[{ pastoId: I.pastoIpe, juntarComLoteId: I.loteSul, novoNome: null, linhas: linhas(10) }], 'destino_invalido'],
    [[{ pastoId: I.pastoIpe, juntarComLoteId: null, novoNome: 'X', linhas: linhas(101) }], 'cabecas_acima_do_lote'],
    [[], 'sem_itens'],
  ])('recusa destinos %j com %s', (destinos, codigo) => {
    expect(erro({ tipo: 'transferencia', payload: { loteId: I.loteGarrotes, destinos } })).toBe(codigo);
  });
});

describe('D-331 · D-354 · D-328 · D-829 · D-184 · rotina do campo', () => {
  it('a vedação sobreposta é recusada e a livre entra, mesmo no futuro', () => {
    const payload = { pastoId: I.pastoIpe, inicio: '2027-05-01', fim: '2027-08-01', motivo: 'vedacao' as const };
    expect(erro({ tipo: 'vedacao', payload })).toBe('vedacao_sobreposta');
    expect(erro({ tipo: 'vedacao', payload: { ...payload, inicio: '2027-07-01' } }, { diaFato: '2027-07-01' })).toBe(
      'aceito',
    );
  });

  it('o sanitário aceita baixa parcial, baixa a dose em gramas e não passa do que falta', () => {
    const payload = { itemId: I.itemVermifugo, loteId: I.loteGarrotes, cabecas: 60 };
    const primeira = aplicarEAnotar(
      pacoteDoCampoDeTeste(),
      lancamentoDeTeste({ tipo: 'aplicacao_sanitaria', payload }),
      { autorId: I.usuario, hoje: HOJE_NO_CAMPO },
    );
    if (!primeira.ok) throw new Error(primeira.erro.codigo);
    expect(quilos(primeira.valor, I.vermifugo)).toBe(1.4);
    const segunda = aplicar({ tipo: 'aplicacao_sanitaria', payload }, {}, primeira.valor);
    expect(segunda).toEqual({
      ok: false,
      erro: { codigo: 'cabecas_acima_do_que_falta', campo: 'cabecas', limite: 40 },
    });
  });

  it('o trato não passa da área do pasto', () => {
    const payload = { operacaoId: I.operacao, pastoId: I.pastoIpe, areaFeitaHa: 31, quantidadeKg: 60 };
    expect(erro({ tipo: 'trato_executado', payload })).toBe('area_maior_que_o_pasto');
    expect(quilos(depois({ tipo: 'trato_executado', payload: { ...payload, areaFeitaHa: 30 } }), I.sal)).toBe(240);
  });

  it('a chuva confere o pluviômetro do retiro e o limite', () => {
    const leituras = [{ pluviometroId: I.pluviometro, milimetros: 32 }];
    expect(erro({ tipo: 'chuva', payload: { retiroId: I.retiroNorte, leituras } })).toBe('aceito');
    expect(erro({ tipo: 'chuva', payload: { retiroId: I.retiroSul, leituras } })).toBe('pluviometro_nao_encontrado');
    expect(
      erro({
        tipo: 'chuva',
        payload: { retiroId: I.retiroNorte, leituras: [{ pluviometroId: I.pluviometro, milimetros: -1 }] },
      }),
    ).toBe('milimetros_invalidos');
  });

  it('a ação feita muda de situação uma vez só', () => {
    const fato = { tipo: 'acao_feita' as const, payload: { acaoId: I.acao, observacao: null } };
    const pacote = depois(fato);
    expect(pacote.acoes[0]).toMatchObject({ situacao: 'feita', feitaEm: HOJE_NO_CAMPO });
    expect(aplicar(fato, {}, pacote)).toMatchObject({ ok: false, erro: { codigo: 'acao_ja_feita' } });
    expect(erro({ tipo: 'acao_comentada', payload: { acaoId: I.acao, texto: '' } })).toBe('texto_obrigatorio');
  });

  it('D-095 · a avaliação confere a infestação de 0 a 5', () => {
    const payload: PayloadsDoCampo['avaliacao_pasto'] = {
      pastoId: I.pastoIpe,
      condicao: 'boa',
      alturaCm: 30,
      infestacao: 2,
      soloExpostoPct: 10,
      invasoras: null,
      perfilInvasoras: null,
      cupins: 'nenhum',
      erosao: 'nenhuma',
      cerca: 'boa',
      cocho: 'bom',
      aguada: 'boa',
      agricultura: null,
      observacao: null,
    };
    expect(erro({ tipo: 'avaliacao_pasto', payload })).toBe('aceito');
    expect(erro({ tipo: 'avaliacao_pasto', payload: { ...payload, infestacao: 6 } })).toBe('infestacao_invalida');
  });

  it('T-550 · a avaliação confere a porcentagem de área com invasoras', () => {
    const payload: PayloadsDoCampo['avaliacao_pasto'] = {
      pastoId: I.pastoIpe,
      condicao: 'regular',
      capim: 'B. brizantha',
      alturaCm: 28,
      infestacao: 2,
      tipoInvasoras: 'mista',
      areaInvasorasPct: 15,
      soloExpostoPct: 10,
      invasoras: 'assa-peixe e malva',
      perfilInvasoras: 'media',
      cupins: 'pouco',
      erosao: 'nenhuma',
      cerca: 'boa',
      cocho: 'bom',
      aguada: 'boa',
      agricultura: null,
      observacao: null,
    };
    expect(erro({ tipo: 'avaliacao_pasto', payload })).toBe('aceito');
    expect(erro({ tipo: 'avaliacao_pasto', payload: { ...payload, areaInvasorasPct: 101 } })).toBe(
      'quantidade_invalida',
    );
  });

  it('T-552 · a vedação com motivo Outro exige o texto do motivo', () => {
    const payload = { pastoId: I.pastoIpe, inicio: '2027-09-01', fim: '2027-10-01', motivo: 'outro' as const };
    expect(erro({ tipo: 'vedacao', payload }, { diaFato: '2027-09-01' })).toBe('motivo_obrigatorio');
    expect(
      erro({ tipo: 'vedacao', payload: { ...payload, motivoOutro: 'Reforma de cerca' } }, { diaFato: '2027-09-01' }),
    ).toBe('aceito');
  });
});

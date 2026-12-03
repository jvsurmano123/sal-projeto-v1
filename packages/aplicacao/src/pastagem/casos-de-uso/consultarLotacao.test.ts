import { describe, expect, it } from 'vitest';
import {
  ErroInterno,
  VERSAO_REGRA_DA_LOTACAO,
  type AjusteLocalDaFazenda,
  type Epoca,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { diaDeTeste, fracaoDeTeste, instanteDeTeste, vedacaoDeTeste } from '@central/dominio/testes';
import { criarRelogioEmMemoria } from '../../testes/emMemoria.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
  type PastagemEmMemoria,
} from '../../testes/lotacaoEmMemoria.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
  RETIRO_DA_SEDE,
  RETIRO_DO_CORREGO,
  VAQUEIRO,
  idDoPasto,
  loteNoPasto,
} from '../../testes/fazendaExemplo.ts';
import type { LoteAtivo } from '../../rebanho/portas.ts';
import type { LotacaoConsultada, LotacaoDoPastoCalculada, LotacaoDoPastoConsultada } from '../lotacaoConsultada.ts';
import { criarLeitorDoCadastroDaPastagemEmMemoria } from '../../testes/pastagemEmMemoria.ts';
import { CADASTRO_DA_FAZENDA_EXEMPLO } from '../../testes/pastosDaFazendaExemplo.ts';
import { criarConsultarLotacao } from './consultarLotacao.ts';

const CASAS = 6;
const MEIO_DA_SECA = diaDeTeste('2026-08-15');
const VEDADO_NA_SECA = vedacaoDeTeste('2026-07-01', '2026-10-31');

type Cenario = {
  readonly pastagem?: PastagemEmMemoria;
  readonly lotes?: ReadonlyArray<LoteAtivo>;
  readonly ajusteDaFazenda?: AjusteLocalDaFazenda;
};

function montarCenario(cenario: Cenario = {}) {
  return criarConsultarLotacao({
    pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: cenario.pastagem ?? PASTAGEM_DA_FAZENDA_EXEMPLO }),
    padroes: criarLeitorDePadroesEmMemoria(
      PADROES_VIGENTES,
      cenario.ajusteDaFazenda === undefined ? {} : { [FAZENDA_EXEMPLO.id]: cenario.ajusteDaFazenda },
    ),
    rebanho: criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: cenario.lotes ?? LOTES_DA_FAZENDA_EXEMPLO }),
    relogio: criarRelogioEmMemoria(instanteDeTeste('2026-08-15T03:30:00Z')),
    cadastro: criarLeitorDoCadastroDaPastagemEmMemoria(CADASTRO_DA_FAZENDA_EXEMPLO),
  });
}

async function consultar(
  cenario: Cenario = {},
  pedido: { readonly epoca?: Epoca; readonly usuario?: UsuarioParaAutorizar } = {},
) {
  return montarCenario(cenario)({
    usuario: pedido.usuario ?? CONSULTOR_RESPONSAVEL,
    fazenda: FAZENDA_EXEMPLO,
    data: MEIO_DA_SECA,
    epoca: pedido.epoca ?? 'seca',
  });
}

function valorDe<T, E>(resultado: Resultado<T, E>): T {
  if (!resultado.ok) {
    throw new ErroInterno(`O teste esperava sucesso: ${JSON.stringify(resultado.erro)}`);
  }
  return resultado.valor;
}

async function lotacaoNaSeca(cenario: Cenario = {}): Promise<LotacaoConsultada> {
  return valorDe(await consultar(cenario));
}

function doPastoNaLista(lotacao: LotacaoConsultada, numero: number): LotacaoDoPastoConsultada {
  const pasto = lotacao.pastos.find((candidato) => candidato.pastoId === idDoPasto(numero));
  if (pasto === undefined) {
    throw new ErroInterno(`Pasto ${String(numero)} não está na lotação`);
  }
  return pasto;
}

function doPasto(lotacao: LotacaoConsultada, numero: number): LotacaoDoPastoCalculada {
  const pasto = doPastoNaLista(lotacao, numero);
  if (pasto.situacao !== 'calculada') {
    throw new ErroInterno(`Pasto ${String(numero)} não foi calculado`);
  }
  return pasto;
}

function semParametrosNosPastos(...numeros: ReadonlyArray<number>): PastagemEmMemoria {
  const semParametros = new Set(numeros.map(idDoPasto));
  return {
    ...PASTAGEM_DA_FAZENDA_EXEMPLO,
    parametros: PASTAGEM_DA_FAZENDA_EXEMPLO.parametros.filter(({ pastoId }) => !semParametros.has(pastoId)),
  };
}

function comVedacaoNoPasto(numero: number): PastagemEmMemoria {
  return { ...PASTAGEM_DA_FAZENDA_EXEMPLO, vedacoes: [{ pastoId: idDoPasto(numero), vedacao: VEDADO_NA_SECA }] };
}

describe('D-310 · D-911 · D-912 · CD-16 · consultar a lotação da Fazenda Exemplo', () => {
  it('CD-16 · na seca a fazenda fica em 103,7% e amarela: carga 448,92 ÷ suporte 432,95 kg PV/ha', async () => {
    const fazenda = valorDe((await lotacaoNaSeca()).fazenda);

    expect(fazenda.cabecas).toBe(447);
    expect(fazenda.carga.kgPvPorHa).toBeCloseTo(448.922597, CASAS);
    expect(fazenda.suporte).toBeCloseTo(432.953502, CASAS);
    expect(fazenda.relacao.situacao === 'calculada' && fazenda.relacao.valor).toBeCloseTo(1.036884, CASAS);
    expect(fazenda.classificacao).toEqual({ faixa: 'amarelo', situacao: 'atencao' });
  });

  it('D-911 · CD-18 · a fazenda mostra o suporte nas águas (698,44) e na seca (432,95)', async () => {
    const fazenda = valorDe((await lotacaoNaSeca()).fazenda);

    expect(fazenda.suporteNasEpocas.nasAguas).toBeCloseTo(698.439992, CASAS);
    expect(fazenda.suporteNasEpocas.naSeca).toBeCloseTo(432.953502, CASAS);
  });

  it('D-141 · CD-15 · a fazenda mostra carga e suporte em UA/ha (kg PV/ha ÷ 450) e o saldo em cabeças', async () => {
    const fazenda = valorDe((await lotacaoNaSeca()).fazenda);

    expect(fazenda.emUaPorHectare.carga).toBeCloseTo(448.922597 / 450, CASAS);
    expect(fazenda.emUaPorHectare.suporte).toBeCloseTo(432.953502 / 450, CASAS);
    expect(fazenda.saldoEmCabecas).toMatchObject({ situacao: 'calculado', origem: 'pesagem' });
    expect(fazenda.saldoEmCabecas.situacao === 'calculado' && fazenda.saldoEmCabecas.cabecas).toBeCloseTo(
      -15.900705,
      CASAS,
    );
  });

  it('nas águas a mesma fazenda usa o suporte das águas e fica verde', async () => {
    const fazenda = valorDe(valorDe(await consultar({}, { epoca: 'aguas' })).fazenda);

    expect(fazenda.suporte).toBeCloseTo(698.439992, CASAS);
    expect(fazenda.classificacao.faixa).toBe('verde');
  });

  it('por pasto: suporte nas duas épocas, carga, relação, faixa, saldo em cabeças e UA/ha', async () => {
    const pasto35 = doPasto(await lotacaoNaSeca(), 35);

    expect(pasto35).toMatchObject({ nome: 'Pasto 35', retiroId: RETIRO_DO_CORREGO });
    expect(pasto35.suporteNasEpocas.nasAguas).toBeCloseTo(733.333333, CASAS);
    expect(pasto35.suporteNasEpocas.naSeca).toBeCloseTo(372.093023, CASAS);
    expect(pasto35.lotacao).toMatchObject({ situacao: 'ocupado', cabecas: 87 });
    const { lotacao } = pasto35;
    expect(lotacao.situacao === 'ocupado' && lotacao.areaEfetiva).toBeCloseTo(15.972, CASAS);
    expect(lotacao.situacao === 'ocupado' && lotacao.carga.kgPvPorHa).toBeCloseTo(2178.812923, CASAS);
    expect(lotacao.situacao === 'ocupado' && lotacao.saldoEmCabecas.cabecas).toBeCloseTo(-72.142326, CASAS);
    expect(lotacao.situacao === 'ocupado' && lotacao.classificacao.faixa).toBe('vermelho');
    expect(pasto35.emUaPorHectare).toMatchObject({ situacao: 'calculada' });
    expect(pasto35.emUaPorHectare.situacao === 'calculada' && pasto35.emUaPorHectare.carga).toBeCloseTo(
      4.841806,
      CASAS,
    );
  });

  it('spec 0005 P-02 · pasto sem gado aparece vazio, com o suporte também em UA/ha', async () => {
    const pasto02 = doPasto(await lotacaoNaSeca(), 2);

    expect(pasto02.lotacao.situacao).toBe('vazio');
    expect(pasto02.lotacao.situacao === 'vazio' && pasto02.lotacao.suporte).toBeCloseTo(604.651163, CASAS);
    expect(pasto02.emUaPorHectare.situacao).toBe('vazio');
    expect(pasto02.emUaPorHectare.situacao === 'vazio' && pasto02.emUaPorHectare.suporte).toBeCloseTo(
      604.651163 / 450,
      CASAS,
    );
  });

  it('por retiro: cada retiro tem a sua carga, o seu suporte e a sua faixa', async () => {
    const { retiros } = await lotacaoNaSeca();
    const sede = valorDe(retiros.find((retiro) => retiro.retiroId === RETIRO_DA_SEDE)?.lotacao ?? falhaDoTeste());
    const corrego = valorDe(retiros.find((retiro) => retiro.retiroId === RETIRO_DO_CORREGO)?.lotacao ?? falhaDoTeste());

    expect(retiros).toHaveLength(2);
    expect(sede).toMatchObject({ cabecas: 277 });
    expect(sede.areaEfetivaEmUso).toBeCloseTo(84.711, CASAS);
    expect(corrego).toMatchObject({ cabecas: 170 });
    expect(corrego.areaEfetivaEmUso).toBeCloseTo(238.984, CASAS);
    expect(corrego.suporteNasEpocas.naSeca).toBeCloseTo(372.093023, CASAS);
  });

  it('D-048 · o ajuste local da fazenda entra na conta: oferta de 4% na seca deixa a fazenda verde', async () => {
    const fazenda = valorDe(
      (
        await lotacaoNaSeca({
          ajusteDaFazenda: {
            justificativa: 'Seca mais branda medida em campo',
            valores: { ofertaDeForragemNaSeca: 0.04 },
          },
        })
      ).fazenda,
    );

    expect(fazenda.suporte).toBeCloseTo(541.191878, 5);
    expect(fazenda.classificacao.faixa).toBe('verde');
  });
});

describe('D-043 · ENG-031 · número sem base aparece como tal', () => {
  it('um lote com peso estimado deixa o pasto e a fazenda "≈ estimado"', async () => {
    const lotes = LOTES_DA_FAZENDA_EXEMPLO.map((lote) =>
      lote.loteId === 'lote-novilhas'
        ? loteNoPasto({
            loteId: 'lote-novilhas',
            pasto: 24,
            categoria: 'novilha',
            cabecas: 8,
            quilos: 296,
            origem: 'estimado',
          })
        : lote,
    );
    const lotacao = await lotacaoNaSeca({ lotes });
    const pasto24 = doPasto(lotacao, 24).lotacao;

    expect(valorDe(lotacao.fazenda).carga.origem).toBe('estimado');
    expect(pasto24.situacao === 'ocupado' && pasto24.carga.origem).toBe('estimado');
    expect(pasto24.situacao === 'ocupado' && pasto24.saldoEmCabecas.origem).toBe('estimado');
  });

  it('D-906 · lote sem pesagem usa a UA de referência e fica "≈ estimado"', async () => {
    const lotes = [
      ...LOTES_DA_FAZENDA_EXEMPLO,
      loteNoPasto({ loteId: 'lote-sem-pesagem', pasto: 2, categoria: 'garrote', cabecas: 50 }),
    ];
    const pasto02 = doPasto(await lotacaoNaSeca({ lotes }), 2).lotacao;

    expect(pasto02.situacao === 'ocupado' && pasto02.pesoMedio).toEqual({ quilos: 315, origem: 'estimado' });
  });

  it('lote a revisar sem peso fica fora da carga e vira aviso com as cabeças, sem peso inventado', async () => {
    const lotes = [
      ...LOTES_DA_FAZENDA_EXEMPLO,
      loteNoPasto({ loteId: 'lote-a-revisar', pasto: 2, categoria: 'a_revisar', cabecas: 30 }),
    ];
    const lotacao = await lotacaoNaSeca({ lotes });

    expect(lotacao.avisos).toEqual([{ codigo: 'lote_sem_peso', loteId: 'lote-a-revisar', cabecas: 30 }]);
    expect(doPasto(lotacao, 2).lotacao.situacao).toBe('vazio');
    expect(valorDe(lotacao.fazenda).cabecas).toBe(447);
  });
});

describe('D-917 · D-331 · pasto vedado sai do suporte até a data de fim', () => {
  it('o Pasto 35 vedado sai da conta e o gado dele vira aviso: a fazenda vai a 108,3%', async () => {
    const lotacao = await lotacaoNaSeca({ pastagem: comVedacaoNoPasto(35) });
    const fazenda = valorDe(lotacao.fazenda);

    expect(fazenda.relacao.situacao === 'calculada' && fazenda.relacao.valor).toBeCloseTo(1.082802, CASAS);
    expect(fazenda.avisos).toEqual([{ codigo: 'gado_em_pasto_vedado', cabecas: 87 }]);
    expect(doPasto(lotacao, 35).lotacao.situacao).toBe('vedado');
    expect(doPasto(lotacao, 35).emUaPorHectare).toEqual({ situacao: 'fora_da_conta' });
  });

  it('retiro com todos os pastos vedados não tem lotação: devolve o motivo, não um número inventado', async () => {
    const vedacoes = Array.from({ length: 20 }, (_, indice) => ({
      pastoId: idDoPasto(indice + 17),
      vedacao: VEDADO_NA_SECA,
    }));
    const { retiros } = await lotacaoNaSeca({ pastagem: { ...PASTAGEM_DA_FAZENDA_EXEMPLO, vedacoes } });

    expect(retiros.find((retiro) => retiro.retiroId === RETIRO_DO_CORREGO)?.lotacao).toEqual({
      ok: false,
      erro: { codigo: 'fazenda_sem_pasto_em_uso' },
    });
  });
});

describe('CD-20 · D-918 · indicadores da fazenda', () => {
  it('2 de 7 lotes acima do tamanho máximo: 71,4%, abaixo da meta de 97% do padrão', async () => {
    const { indicadores } = await lotacaoNaSeca();

    expect(indicadores.lotesAdequados).toMatchObject({
      ok: true,
      valor: { abaixoDaMeta: true, lotesAvaliados: 7, lotesAcimaDoLimite: 2 },
    });
    expect(indicadores.lotesAdequados.ok && indicadores.lotesAdequados.valor.percentual).toBeCloseTo(0.714286, CASAS);
  });

  it('% de pastos ocupados dentro do suporte conta só os 5 pastos com gado, com a meta de 90% do padrão', async () => {
    const { indicadores } = await lotacaoNaSeca();

    expect(indicadores.pastosDentroDoSuporte).toEqual({
      ok: true,
      valor: { percentual: 0, abaixoDaMeta: true, pastosOcupados: 5, pastosAcimaDoSuporte: 5 },
    });
  });

  it('ENG-031 · fazenda sem gado não tem indicador de pastos: devolve o motivo', async () => {
    const { indicadores } = await lotacaoNaSeca({ lotes: [] });

    expect(indicadores.pastosDentroDoSuporte).toEqual({ ok: false, erro: { codigo: 'sem_pastos_ocupados' } });
    expect(indicadores.lotesAdequados).toEqual({
      ok: false,
      erro: { codigo: 'sem_lotes_avaliados', lotesSemClasse: 0 },
    });
  });
});

describe('D-722 · a lotação devolve as versões de padrão e da regra usadas', () => {
  it('forrageiras v4, parâmetros de manejo v2, categorias v1 e a versão da regra da lotação', async () => {
    expect((await lotacaoNaSeca()).versoesUsadas).toEqual({
      padroes: [
        { tipo: 'forrageiras', numero: 4 },
        { tipo: 'parametros_manejo', numero: 2 },
        { tipo: 'categorias', numero: 1 },
      ],
      regra: VERSAO_REGRA_DA_LOTACAO,
    });
  });
});

describe('ENG-216 · D-730 · sem data informada, o dia vem da porta Relogio no fuso da fazenda', () => {
  it('00h30 UTC de 15/08 em Cuiabá ainda é 14/08: a vedação que começa no dia 15 não vale', async () => {
    const consultarLotacao = montarCenario({
      pastagem: {
        ...PASTAGEM_DA_FAZENDA_EXEMPLO,
        vedacoes: [{ pastoId: idDoPasto(35), vedacao: vedacaoDeTeste('2026-08-15', '2026-10-31') }],
      },
    });

    const lotacao = valorDe(
      await consultarLotacao({ usuario: CONSULTOR_RESPONSAVEL, fazenda: FAZENDA_EXEMPLO, epoca: 'seca' }),
    );

    expect(lotacao.referencia).toEqual({ dia: '2026-08-14', epoca: 'seca' });
    expect(doPasto(lotacao, 35).lotacao.situacao).toBe('ocupado');
  });
});

describe('D-714 · ENG-028 · quem pode consultar a lotação', () => {
  it('o vaqueiro da fazenda vê a lotação', async () => {
    expect((await consultar({}, { usuario: VAQUEIRO })).ok).toBe(true);
  });

  it('sem vínculo com a fazenda, devolve o erro de autorização', async () => {
    expect(await consultar({}, { usuario: CONSULTOR_DE_OUTRA_FAZENDA })).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: 'ver_a_fazenda', fazendaId: FAZENDA_EXEMPLO.id },
    });
  });
});

describe('D-844 · ENG-031 · pasto sem parâmetros fica "a revisar" e não derruba a consulta', () => {
  it('o pasto sem parâmetros entra a revisar, com as cabeças, e os outros pastos são calculados', async () => {
    const lotacao = await lotacaoNaSeca({ pastagem: semParametrosNosPastos(3, 35) });

    expect(doPastoNaLista(lotacao, 35)).toEqual({
      situacao: 'sem_parametros',
      pastoId: idDoPasto(35),
      nome: 'Pasto 35',
      retiroId: RETIRO_DO_CORREGO,
      cabecas: 87,
    });
    expect(doPastoNaLista(lotacao, 3)).toMatchObject({ situacao: 'sem_parametros', cabecas: 0 });
    expect(doPasto(lotacao, 1).lotacao).toMatchObject({ situacao: 'ocupado', cabecas: 146 });
    expect(lotacao.pastos).toHaveLength(36);
  });

  it('fica fora do suporte e da carga da fazenda, com a contagem e o aviso das cabeças a revisar', async () => {
    const lotacao = await lotacaoNaSeca({ pastagem: semParametrosNosPastos(3, 35) });
    const fazenda = valorDe(lotacao.fazenda);

    expect(fazenda.areaEfetivaEmUso).toBeCloseTo(323.695 - 6.327 - 15.972, CASAS);
    expect(fazenda.cabecas).toBe(360);
    expect(lotacao.pastosSemParametros).toBe(2);
    expect(lotacao.avisos).toEqual([
      { codigo: 'pasto_sem_parametros', pastoId: idDoPasto(3), cabecas: 0 },
      { codigo: 'pasto_sem_parametros', pastoId: idDoPasto(35), cabecas: 87 },
    ]);
  });

  it('o indicador de pastos dentro do suporte conta só os pastos calculados', async () => {
    const { indicadores } = await lotacaoNaSeca({ pastagem: semParametrosNosPastos(35) });

    expect(indicadores.pastosDentroDoSuporte).toMatchObject({ ok: true, valor: { pastosOcupados: 4 } });
  });

  it('com todos os pastos sem parâmetros, todos ficam a revisar e a fazenda devolve o motivo', async () => {
    const pastagem = { ...PASTAGEM_DA_FAZENDA_EXEMPLO, parametros: [] };
    const lotacao = await lotacaoNaSeca({ pastagem });

    expect(lotacao.pastosSemParametros).toBe(36);
    expect(lotacao.fazenda).toEqual({ ok: false, erro: { codigo: 'fazenda_sem_pasto_em_uso' } });
    expect(lotacao.pastos.every(({ situacao }) => situacao === 'sem_parametros')).toBe(true);
  });
});

describe('D-844 · lote em pasto desconhecido não some em silêncio', () => {
  it('vira aviso com o lote, o pasto e as cabeças, e não entra na carga', async () => {
    const lotes = [
      ...LOTES_DA_FAZENDA_EXEMPLO,
      loteNoPasto({ loteId: 'lote-perdido', pasto: 99, categoria: 'garrote', cabecas: 40, quilos: 300 }),
    ];
    const lotacao = await lotacaoNaSeca({ lotes });

    expect(lotacao.avisos).toEqual([
      { codigo: 'lote_em_pasto_desconhecido', loteId: 'lote-perdido', pastoId: idDoPasto(99), cabecas: 40 },
    ]);
    expect(valorDe(lotacao.fazenda).cabecas).toBe(447);
  });

  it('lote sem peso em pasto desconhecido também conta as cabeças, num aviso só', async () => {
    const lotes = [loteNoPasto({ loteId: 'lote-perdido', pasto: 99, categoria: 'a_revisar', cabecas: 12 })];

    expect((await lotacaoNaSeca({ lotes })).avisos).toEqual([
      { codigo: 'lote_em_pasto_desconhecido', loteId: 'lote-perdido', pastoId: idDoPasto(99), cabecas: 12 },
    ]);
  });

  it('lote no curral não é aviso', async () => {
    const noCurral: LoteAtivo = {
      ...loteNoPasto({ loteId: 'lote-no-curral', pasto: 1, categoria: 'garrote', cabecas: 30, quilos: 300 }),
      local: { tipo: 'curral' },
    };
    const lotacao = await lotacaoNaSeca({ lotes: [noCurral] });

    expect(lotacao.avisos).toEqual([]);
  });
});

describe('ENG-031 · pasto com parâmetros sem base para o suporte devolve o motivo, não um suporte inventado', () => {
  it('pasto com forrageira fora do padrão vigente', async () => {
    const pastagem = {
      ...PASTAGEM_DA_FAZENDA_EXEMPLO,
      parametros: PASTAGEM_DA_FAZENDA_EXEMPLO.parametros.map((parametro) =>
        parametro.pastoId === idDoPasto(4) ? { ...parametro, forrageiraId: 'forrageira-aposentada' } : parametro,
      ),
    };

    expect(await consultar({ pastagem })).toEqual({
      ok: false,
      erro: { codigo: 'forrageira_fora_do_padrao', pastoId: idDoPasto(4), forrageiraId: 'forrageira-aposentada' },
    });
  });

  it('D-097 · pasto com produção efetiva abaixo do diferimento devolve o erro do cálculo com o pasto', async () => {
    const pastagem = {
      ...PASTAGEM_DA_FAZENDA_EXEMPLO,
      parametros: PASTAGEM_DA_FAZENDA_EXEMPLO.parametros.map((parametro) =>
        parametro.pastoId === idDoPasto(5) ? { ...parametro, fracaoDeProducaoEfetiva: fracaoDeTeste(0.5) } : parametro,
      ),
    };

    expect(await consultar({ pastagem })).toEqual({
      ok: false,
      erro: {
        codigo: 'parametros_do_pasto_invalidos',
        pastoId: idDoPasto(5),
        motivo: { codigo: 'diferimento_acima_da_producao_efetiva', diferimento: 6500, producaoEfetiva: 5500 },
      },
    });
  });
});

describe('ENG-031 · a falha de conexão de qualquer leitor chega à tela como Resultado', () => {
  it.each(['sem_conexao', 'falha_no_servidor'] as const)(
    'rebanho sem resposta (%s) devolve a falha',
    async (codigo) => {
      const consultarLotacao = criarConsultarLotacao({
        pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_DA_FAZENDA_EXEMPLO }),
        padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
        rebanho: { lerLotesAtivos: () => Promise.resolve({ ok: false, erro: { codigo } }) },
        cadastro: criarLeitorDoCadastroDaPastagemEmMemoria(CADASTRO_DA_FAZENDA_EXEMPLO),
        relogio: criarRelogioEmMemoria(instanteDeTeste('2026-08-15T03:30:00Z')),
      });

      expect(
        await consultarLotacao({ usuario: CONSULTOR_RESPONSAVEL, fazenda: FAZENDA_EXEMPLO, epoca: 'seca' }),
      ).toEqual({ ok: false, erro: { codigo } });
    },
  );
});

function falhaDoTeste(): never {
  throw new ErroInterno('retiro não encontrado na lotação');
}

describe('T-232 · D-917 · D-918 · a lotação traz o cadastro que a tela mostra junto dos números', () => {
  it('cada pasto vem com o nome do retiro e da forrageira', async () => {
    const { cadastro } = valorDe(await consultar());

    expect(cadastro.pastos.find((pasto) => pasto.pastoId === idDoPasto(1))).toEqual({
      pastoId: idDoPasto(1),
      retiro: { id: RETIRO_DA_SEDE, nome: 'Sede' },
      forrageira: { id: 'forrageira-braquiarao', nome: 'Braquiarão' },
      vedadoAte: undefined,
    });
  });

  it('o pasto vedado no dia traz a data de fim da vedação', async () => {
    const pastagem = {
      ...PASTAGEM_DA_FAZENDA_EXEMPLO,
      vedacoes: [{ pastoId: idDoPasto(2), vedacao: VEDADO_NA_SECA }],
    };

    const { cadastro } = valorDe(await consultar({ pastagem }));

    expect(cadastro.pastos.find((pasto) => pasto.pastoId === idDoPasto(2))?.vedadoAte).toBe('2026-10-31');
  });

  it('D-916 · os dias e os meses de cada época vêm do calendário da fazenda', async () => {
    const { cadastro } = valorDe(await consultar());

    expect(cadastro.epocas).toEqual({
      aguas: { dias: 150, meses: [11, 12, 1, 2, 3] },
      seca: { dias: 215, meses: [4, 5, 6, 7, 8, 9, 10] },
    });
  });

  it('D-918 · lista os lotes acima do tamanho máximo com o limite e o excesso', async () => {
    const lotes = [
      ...LOTES_DA_FAZENDA_EXEMPLO,
      loteNoPasto({ loteId: 'lote-grande', pasto: 3, categoria: 'garrote', cabecas: 320, quilos: 300 }),
    ];

    const { cadastro } = valorDe(await consultar({ lotes }));

    expect(cadastro.lotesAtivos).toBe(lotes.length);
    expect(cadastro.lotesAcimaDoMaximo).toContainEqual(
      expect.objectContaining({ loteId: 'lote-grande', classe: 'garrotes', cabecas: 320 }),
    );
    const grande = cadastro.lotesAcimaDoMaximo.find((lote) => lote.loteId === 'lote-grande');
    expect(grande === undefined ? undefined : grande.cabecas - grande.limite).toBe(grande?.excesso);
  });
});

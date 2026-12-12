import type { NotaDoIndicadorDaTelaDeVisao, TomDaTelaDeVisao } from '../pagina-do-cliente/index.ts';
import { linhaDaComposicaoDaLinha } from './composicaoDoLote.ts';
import type { LeituraDoPbc, LinhaDeBaseDoPbc } from './leituraDoPbc.ts';
import {
  abatesEARROBAS,
  agregarRebanho,
  alvoDoPan,
  chuvaDosEventos,
  consumoDasDistribuicoes,
  gmdDasPesagens,
  mortalidadeDosEventos,
  numeroDoPayload,
  textoDoPayload,
} from './agregadosDoPbc.ts';
import { PESO_PADRAO_DO_SACO, custoDoPeriodo, percentual, rotuloDaEntrega, type BaseDoPbc } from './auxiliaresDoPbc.ts';
import { pastosDaTela, type LeituraDosPastos } from './pastosDoPbc.ts';

const PERCENTUAL = 100;
const DIAS_DA_SEMANA = 7;
const GRAMAS_POR_KG = 1000;

export type AreasDosTratosDoPbc = { readonly planejada: number; readonly executada: number };

export type MetaDoPbc = { readonly rotulo: string; readonly valor: string; readonly tom: TomDaTelaDeVisao };

export type ComplementosDoPbc = {
  readonly itensDoPan: ReadonlyArray<{ readonly categoria_id: string; readonly g_cab_dia: number | null }>;
  readonly rebanhoPlanejado: ReadonlyArray<{ readonly categoria_id: string; readonly cabecas: number }>;
  readonly suplementosDoPan: ReadonlyArray<{ readonly suplemento_id: string; readonly peso_saco_kg: number | null }>;
  readonly custos: ReadonlyArray<{ readonly suplemento_id: string | null; readonly custo_kg: number | null }>;
  readonly chuvas: ReadonlyArray<{ readonly tipo: string; readonly dia_fato: string; readonly payload: unknown }>;
  readonly tratosDoMes: AreasDosTratosDoPbc | null;
  readonly metas: ReadonlyArray<MetaDoPbc>;
};

export type OperacaoDosTratosNoPbc = {
  readonly mes: number;
  readonly areaPlanejadaHa: number;
  readonly areaFeitaHa: number;
};

export function areasDosTratosDoMes(
  operacoes: ReadonlyArray<OperacaoDosTratosNoPbc>,
  mes: number,
): AreasDosTratosDoPbc {
  const doMes = operacoes.filter((operacao) => operacao.mes === mes);
  return {
    planejada: doMes.reduce((soma, operacao) => soma + operacao.areaPlanejadaHa, 0),
    executada: doMes.reduce((soma, operacao) => soma + operacao.areaFeitaHa, 0),
  };
}

export type OperacaoLidaDosTratosNoPbc = {
  readonly id: string;
  readonly mes: number;
  readonly pastos: ReadonlyArray<{ readonly pastoId: string; readonly areaHa: number }>;
};

export type ExecucaoLidaDosTratosNoPbc = {
  readonly operacaoId: string;
  readonly pastoId: string;
  readonly areaFeitaHa: number;
};

export function operacoesDosTratosNoPbc(
  operacoes: ReadonlyArray<OperacaoLidaDosTratosNoPbc>,
  execucoes: ReadonlyArray<ExecucaoLidaDosTratosNoPbc>,
): ReadonlyArray<OperacaoDosTratosNoPbc> {
  return operacoes.map((operacao) => {
    const pastosDoPlano = new Set(operacao.pastos.map((pasto) => pasto.pastoId));
    return {
      mes: operacao.mes,
      areaPlanejadaHa: operacao.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0),
      areaFeitaHa: execucoes
        .filter((execucao) => execucao.operacaoId === operacao.id && pastosDoPlano.has(execucao.pastoId))
        .reduce((soma, execucao) => soma + execucao.areaFeitaHa, 0),
    };
  });
}

export type PastagemDoPbc = { readonly ok: true; readonly valor: LeituraDosPastos } | { readonly ok: false };

type ComposicaoDoLote = ReadonlyArray<NonNullable<ReturnType<typeof valorDaLinha>>>;

function valorDaLinha(linha: Parameters<typeof linhaDaComposicaoDaLinha>[0]) {
  const convertida = linhaDaComposicaoDaLinha(linha);
  return convertida.ok ? convertida.valor : undefined;
}

function composicoes(
  pastagem: PastagemDoPbc,
): ReadonlyArray<{ readonly nome: string; readonly composicao: ComposicaoDoLote }> {
  if (!pastagem.ok) return [];
  return pastagem.valor.lotes.map((lote) => ({
    nome: lote.nome,
    composicao: lote.lote_composicao.flatMap((linha) => {
      const valor = valorDaLinha(linha);
      return valor === undefined ? [] : [valor];
    }),
  }));
}

function cabecasPorLote(pastagem: PastagemDoPbc): ReadonlyMap<string, number> {
  if (!pastagem.ok) return new Map();
  return new Map(
    pastagem.valor.lotes.map((lote) => [
      lote.id,
      lote.lote_composicao.reduce((soma, linha) => soma + linha.cabecas, 0),
    ]),
  );
}

function pesoPorSuplemento(suplementos: ComplementosDoPbc['suplementosDoPan']): ReadonlyMap<string, number> {
  return new Map(
    suplementos.flatMap((linha) =>
      linha.peso_saco_kg === null ? [] : [[linha.suplemento_id, linha.peso_saco_kg] as const],
    ),
  );
}

function acoesDoAno(base: BaseDoPbc) {
  const doAno = base.acoes.filter((acao) => acao.prazo.startsWith(String(base.ano)));
  return {
    total: doAno.length,
    feitas: doAno.filter((acao) => acao.situacao === 'feita' || acao.situacao === 'validada').length,
    abertas: doAno.filter((acao) => acao.situacao === 'aberta'),
  };
}

type EntradaDosComponentes = {
  readonly consumo: ReturnType<typeof consumoDasDistribuicoes>;
  readonly alvo: ReturnType<typeof alvoDoPan>;
  readonly tratos: AreasDosTratosDoPbc | null;
  readonly acoes: ReturnType<typeof acoesDoAno>;
  readonly aparelhos: BaseDoPbc['aparelhos'];
};

function componentesDaExecucao({ consumo, alvo, tratos, acoes, aparelhos }: EntradaDosComponentes) {
  const componentes: { rotulo: string; percentual: number }[] = [];
  if (consumo !== null && alvo !== null) {
    const desvio = Math.abs(
      ((consumo.gramasPorCabecaDia - alvo.gramasPorCabecaDia) / Math.max(alvo.gramasPorCabecaDia, 1)) * PERCENTUAL,
    );
    componentes.push({ rotulo: 'cocho', percentual: percentual(PERCENTUAL - desvio) });
  }
  if (tratos !== null && tratos.planejada > 0)
    componentes.push({ rotulo: 'tratos', percentual: percentual((tratos.executada / tratos.planejada) * PERCENTUAL) });
  if (acoes.total > 0)
    componentes.push({ rotulo: 'ações', percentual: percentual((acoes.feitas / acoes.total) * PERCENTUAL) });
  if (aparelhos.length > 0) {
    const pendentes = aparelhos.reduce((soma, aparelho) => soma + aparelho.pendentes, 0);
    componentes.push({ rotulo: 'lançamentos em dia', percentual: pendentes === 0 ? PERCENTUAL : 0 });
  }
  return componentes;
}

export type RegistrosDoPbc = {
  readonly notas: ReadonlyArray<NotaDoIndicadorDaTelaDeVisao>;
  readonly linhaDeBase: LinhaDeBaseDoPbc;
};

type ParteDoPbc = Omit<LeituraDoPbc, 'notas' | 'linhaDeBase'>;

function parteDoRebanho(base: BaseDoPbc, pastagem: PastagemDoPbc) {
  const rebanho = agregarRebanho(composicoes(pastagem), new Map(base.categorias.map((c) => [c.codigo, c.nome])));
  const eventos = base.rebanhoEventos;
  const mortes = eventos.filter((evento) => (numeroDoPayload(evento.payload, 'cabecas') ?? 0) > 0);
  const producao = abatesEARROBAS(
    eventos.filter((evento) => evento.tipo === 'abate' && evento.dia_fato >= base.inicio90),
  );
  return {
    pastos: pastagem.ok ? pastosDaTela(pastagem.valor) : [],
    rebanho: {
      cabecas: rebanho.cabecas,
      ua: rebanho.ua,
      lotes: rebanho.lotes,
      semPesagem: rebanho.semPesagem,
      categorias: rebanho.categorias,
    },
    gmd: gmdDasPesagens(eventos.filter((evento) => textoDoPayload(evento.payload, 'loteId') !== undefined)),
    mortalidade: mortalidadeDosEventos(mortes, rebanho.cabecas),
    abates: producao.abates,
    arrobas: producao.arrobas,
  } satisfies Partial<ParteDoPbc>;
}

type EntradaDaNutricao = {
  readonly base: BaseDoPbc;
  readonly pastagem: PastagemDoPbc;
  readonly complementos: ComplementosDoPbc;
  readonly cabecas: number;
};

function acoesDaLeitura(base: BaseDoPbc) {
  const acoes = acoesDoAno(base);
  return {
    acoes,
    resumo: {
      abertas: acoes.abertas.length,
      vencidas: acoes.abertas.filter((acao) => acao.prazo < base.hojeIso).length,
      feitas: acoes.feitas,
      total: acoes.total,
    },
  };
}

function parteDaNutricao({ base, pastagem, complementos, cabecas }: EntradaDaNutricao) {
  const consumo = consumoDasDistribuicoes({
    eventos: base.distribuicoes,
    pesoDoSacoPorSuplemento: pesoPorSuplemento(complementos.suplementosDoPan),
    cabecasPorLote: cabecasPorLote(pastagem),
    pesoPadraoDoSaco: PESO_PADRAO_DO_SACO,
  });
  const alvo = alvoDoPan(complementos.itensDoPan, complementos.rebanhoPlanejado);
  const { acoes, resumo } = acoesDaLeitura(base);
  return {
    consumo:
      consumo === null || alvo === null ? null : { real: consumo.gramasPorCabecaDia, alvo: alvo.gramasPorCabecaDia },
    custo: custoDoPeriodo(complementos.custos, consumo, alvo),
    suplementoKg: consumo?.kg ?? 0,
    demandaDaSemanaKg: alvo === null ? null : (alvo.gramasPorCabecaDia * cabecas * DIAS_DA_SEMANA) / GRAMAS_POR_KG,
    chuva: chuvaDosEventos(complementos.chuvas, base.ano),
    acoes: resumo,
    indice: componentesDaExecucao({
      consumo,
      alvo,
      tratos: complementos.tratosDoMes,
      acoes,
      aparelhos: base.aparelhos,
    }),
  } satisfies Partial<ParteDoPbc>;
}

function leituraSemRegistros(base: BaseDoPbc, pastagem: PastagemDoPbc, complementos: ComplementosDoPbc): ParteDoPbc {
  const doRebanho = parteDoRebanho(base, pastagem);
  return {
    hojeIso: base.hojeIso,
    fazenda: base.fazenda.nome,
    cliente: base.fazenda.cliente?.nome ?? 'Cliente',
    consultora: base.consultora,
    ...doRebanho,
    ...parteDaNutricao({ base, pastagem, complementos, cabecas: doRebanho.rebanho.cabecas }),
    alertasCriticos: base.alertas.filter((alerta) => alerta.situacao === 'aberto' && alerta.gravidade === 'critico')
      .length,
    entregas: base.entregas.flatMap((linha) => {
      const entrega = rotuloDaEntrega(linha);
      return entrega === undefined ? [] : [entrega];
    }),
    metas: complementos.metas,
  };
}

export function montarLeituraDoPbc(
  base: BaseDoPbc,
  pastagem: PastagemDoPbc,
  extras: { readonly complementos: ComplementosDoPbc; readonly registros: RegistrosDoPbc },
): LeituraDoPbc {
  return {
    ...leituraSemRegistros(base, pastagem, extras.complementos),
    notas: extras.registros.notas,
    linhaDeBase: extras.registros.linhaDeBase,
  };
}

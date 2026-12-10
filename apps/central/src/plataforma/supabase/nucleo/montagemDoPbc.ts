import type { NotaDoIndicadorDaTelaDeVisao } from '@central/aplicacao';
import { linhaDeBaseDoPbc } from './antesEDepoisDoPbc.ts';
import { linhaDaComposicaoDaLinha } from '../linhasDoRebanho.ts';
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
import type { LeituraDoPbc } from './pbcDaFazenda.ts';
import type { ComplementosDoPbc } from './consultasDoPbc.ts';
import { pastosDaTela, type LeituraDosPastos } from './pastosDaTela.ts';

type PastagemLida = { readonly ok: true; readonly valor: LeituraDosPastos } | { readonly ok: false };

type ComposicaoDoLote = ReadonlyArray<NonNullable<ReturnType<typeof valorDaLinha>>>;

function valorDaLinha(linha: Parameters<typeof linhaDaComposicaoDaLinha>[0]) {
  const convertida = linhaDaComposicaoDaLinha(linha);
  return convertida.ok ? convertida.valor : undefined;
}

function composicoes(
  pastagem: PastagemLida,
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

function cabecasPorLote(pastagem: PastagemLida): ReadonlyMap<string, number> {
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

type AreasDosTratos = { readonly planejada: number; readonly executada: number };

function areasDosTratos(complementos: ComplementosDoPbc, mes: number): AreasDosTratos {
  if (!complementos.tratos.ok) return { planejada: 0, executada: 0 };
  const operacoes = complementos.tratos.valor.conteudo.operacoes.filter((operacao) => operacao.mesNumero === mes);
  return {
    planejada: operacoes.reduce((soma, operacao) => soma + operacao.areaPlanejadaHa, 0),
    executada: operacoes.reduce(
      (soma, operacao) => soma + operacao.execucoes.reduce((total, execucao) => total + execucao.areaFeitaHa, 0),
      0,
    ),
  };
}

type EntradaDosComponentes = {
  readonly consumo: ReturnType<typeof consumoDasDistribuicoes>;
  readonly alvo: ReturnType<typeof alvoDoPan>;
  readonly tratos: AreasDosTratos;
  readonly acoes: ReturnType<typeof acoesDoAno>;
  readonly aparelhos: BaseDoPbc['aparelhos'];
};

function componentesDaExecucao({ consumo, alvo, tratos, acoes, aparelhos }: EntradaDosComponentes) {
  const componentes: { rotulo: string; percentual: number }[] = [];
  if (consumo !== null && alvo !== null) {
    const desvio = Math.abs(
      ((consumo.gramasPorCabecaDia - alvo.gramasPorCabecaDia) / Math.max(alvo.gramasPorCabecaDia, 1)) * 100,
    );
    componentes.push({ rotulo: 'cocho', percentual: percentual(100 - desvio) });
  }
  if (tratos.planejada > 0)
    componentes.push({ rotulo: 'tratos', percentual: percentual((tratos.executada / tratos.planejada) * 100) });
  if (acoes.total > 0)
    componentes.push({ rotulo: 'ações', percentual: percentual((acoes.feitas / acoes.total) * 100) });
  if (aparelhos.length > 0) {
    const pendentes = aparelhos.reduce((soma, aparelho) => soma + aparelho.pendentes, 0);
    componentes.push({ rotulo: 'lançamentos em dia', percentual: pendentes === 0 ? 100 : 0 });
  }
  return componentes;
}

type MetaDoPbc = {
  readonly rotulo: string;
  readonly valor: string;
  readonly tom: 'neutro' | 'ok' | 'warning' | 'danger' | 'estimado';
};

function metasDoPbc(complementos: ComplementosDoPbc): ReadonlyArray<MetaDoPbc> {
  if (!complementos.metas.ok) return [];
  return complementos.metas.valor.conteudo.indicadores.slice(0, 3).map((indicador) => ({
    rotulo: `${indicador.nome} · acordado ${indicador.acordado ?? indicador.sugestao}`,
    valor: indicador.situacao.palavra,
    tom: indicador.situacao.estado === 'estimated' ? 'estimado' : indicador.situacao.estado,
  }));
}

export type RegistrosDoPbc = {
  readonly notas: ReadonlyArray<NotaDoIndicadorDaTelaDeVisao>;
  readonly implantadaEm: string | null;
};

function leituraSemRegistros(
  base: BaseDoPbc,
  pastagem: PastagemLida,
  complementos: ComplementosDoPbc,
): Omit<LeituraDoPbc, 'notas' | 'linhaDeBase'> {
  const rebanho = agregarRebanho(composicoes(pastagem), new Map(base.categorias.map((c) => [c.codigo, c.nome])));
  const consumo = consumoDasDistribuicoes({
    eventos: base.distribuicoes,
    pesoDoSacoPorSuplemento: pesoPorSuplemento(complementos.suplementosDoPan),
    cabecasPorLote: cabecasPorLote(pastagem),
    pesoPadraoDoSaco: PESO_PADRAO_DO_SACO,
  });
  const alvo = alvoDoPan(complementos.itensDoPan, complementos.rebanhoPlanejado);
  const eventos = base.rebanhoEventos;
  const mortes = eventos.filter((evento) => (numeroDoPayload(evento.payload, 'cabecas') ?? 0) > 0);
  const acoes = acoesDoAno(base);
  const producao = abatesEARROBAS(
    eventos.filter((evento) => evento.tipo === 'abate' && evento.dia_fato >= base.inicio90),
  );
  const tratos = areasDosTratos(complementos, base.mes);
  return {
    hojeIso: base.hojeIso,
    fazenda: base.fazenda.nome,
    cliente: base.fazenda.cliente?.nome ?? 'Cliente',
    consultora: base.consultora,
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
    consumo:
      consumo === null || alvo === null ? null : { real: consumo.gramasPorCabecaDia, alvo: alvo.gramasPorCabecaDia },
    custo: custoDoPeriodo(complementos.custos, consumo, alvo),
    suplementoKg: consumo?.kg ?? 0,
    demandaDaSemanaKg: alvo === null ? null : (alvo.gramasPorCabecaDia * rebanho.cabecas * 7) / 1000,
    chuva: chuvaDosEventos(complementos.chuvas, base.ano),
    acoes: {
      abertas: acoes.abertas.length,
      vencidas: acoes.abertas.filter((acao) => acao.prazo < base.hojeIso).length,
      feitas: acoes.feitas,
      total: acoes.total,
    },
    alertasCriticos: base.alertas.filter((alerta) => alerta.situacao === 'aberto' && alerta.gravidade === 'critico')
      .length,
    entregas: base.entregas.flatMap((linha) => {
      const entrega = rotuloDaEntrega(linha);
      return entrega === undefined ? [] : [entrega];
    }),
    indice: componentesDaExecucao({ consumo, alvo, tratos, acoes, aparelhos: base.aparelhos }),
    metas: metasDoPbc(complementos),
    abates: producao.abates,
    arrobas: producao.arrobas,
  };
}

export function montarLeituraDoPbc(
  base: BaseDoPbc,
  pastagem: PastagemLida,
  extras: { readonly complementos: ComplementosDoPbc; readonly registros: RegistrosDoPbc },
): LeituraDoPbc {
  return {
    ...leituraSemRegistros(base, pastagem, extras.complementos),
    notas: extras.registros.notas,
    linhaDeBase: linhaDeBaseDoPbc({
      implantadaEm: extras.registros.implantadaEm,
      hojeIso: base.hojeIso,
      eventos: base.rebanhoEventos,
    }),
  };
}

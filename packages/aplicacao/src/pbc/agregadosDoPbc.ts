import type { CategoriaDoPbc } from './leituraDoPbc.ts';

const KG_POR_ARROBA = 15;
const KG_POR_UA = 450;
const GRAMAS_POR_KG = 1000;
const PERCENTUAL = 100;
const MS_POR_DIA = 86_400_000;
const DIAS_DA_JANELA_DA_CONSUMO = 30;

export type EventoBruto = { readonly tipo: string; readonly dia_fato: string; readonly payload: unknown };

function campo(payload: unknown, chave: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(chave in payload)) return null;
  const valor: unknown = Reflect.get(payload, chave);
  return valor;
}

export function textoDoPayload(payload: unknown, chave: string): string | undefined {
  const valor = campo(payload, chave);
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

export function numeroDoPayload(payload: unknown, chave: string): number | undefined {
  const valor = campo(payload, chave);
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function linhasDoPayload(payload: unknown): ReadonlyArray<unknown> {
  const linhas = campo(payload, 'linhas');
  return Array.isArray(linhas) ? linhas : [];
}

export type RebanhoAgregado = {
  readonly cabecas: number;
  readonly ua: number;
  readonly lotes: number;
  readonly semPesagem: number;
  readonly categorias: ReadonlyArray<CategoriaDoPbc>;
};

type LoteParaAgregar = {
  readonly nome: string;
  readonly composicao: ReadonlyArray<{
    readonly categoria: string;
    readonly cabecas: number;
    readonly pesoMedio?: { readonly quilos: number; readonly origem: string };
  }>;
};

type SomaDoLote = { readonly cabecas: number; readonly ua: number; readonly semPeso: boolean };

function somarLote(lote: LoteParaAgregar, porCategoria: Map<string, number>): SomaDoLote {
  let cabecas = 0;
  let ua = 0;
  let semPeso = false;
  for (const linha of lote.composicao) {
    cabecas += linha.cabecas;
    porCategoria.set(linha.categoria, (porCategoria.get(linha.categoria) ?? 0) + linha.cabecas);
    if (linha.pesoMedio === undefined) {
      semPeso = true;
      continue;
    }
    ua += (linha.cabecas * linha.pesoMedio.quilos) / KG_POR_UA;
    if (linha.pesoMedio.origem === 'estimado') semPeso = true;
  }
  return { cabecas, ua, semPeso };
}

export function agregarRebanho(
  lotes: ReadonlyArray<LoteParaAgregar>,
  nomesDasCategorias: ReadonlyMap<string, string>,
): RebanhoAgregado {
  const porCategoria = new Map<string, number>();
  let cabecas = 0;
  let ua = 0;
  let semPesagem = 0;
  for (const lote of lotes) {
    const soma = somarLote(lote, porCategoria);
    cabecas += soma.cabecas;
    ua += soma.ua;
    if (soma.semPeso) semPesagem += 1;
  }
  const categorias = [...porCategoria]
    .map(([codigo, quantidade]) => ({ nome: nomesDasCategorias.get(codigo) ?? codigo, cabecas: quantidade }))
    .sort((a, b) => b.cabecas - a.cabecas);
  return { cabecas, ua, lotes: lotes.length, semPesagem, categorias };
}

export type ConsumoAgregado = {
  readonly kg: number;
  readonly cabecasDia: number;
  readonly gramasPorCabecaDia: number;
} | null;

type LeituraDoConsumo = {
  readonly eventos: ReadonlyArray<EventoBruto>;
  readonly pesoDoSacoPorSuplemento: ReadonlyMap<string, number>;
  readonly cabecasPorLote: ReadonlyMap<string, number>;
  readonly pesoPadraoDoSaco: number;
};

function kgPorLoteDasDistribuicoes({
  eventos,
  pesoDoSacoPorSuplemento,
  pesoPadraoDoSaco,
}: Omit<LeituraDoConsumo, 'cabecasPorLote'>): ReadonlyMap<string, number> {
  const kgPorLote = new Map<string, number>();
  for (const evento of eventos) {
    const loteId = textoDoPayload(evento.payload, 'loteId');
    const suplementoId = textoDoPayload(evento.payload, 'suplementoId');
    const sacos = numeroDoPayload(evento.payload, 'sacos');
    if (loteId === undefined || sacos === undefined) continue;
    const peso =
      (suplementoId === undefined ? undefined : pesoDoSacoPorSuplemento.get(suplementoId)) ?? pesoPadraoDoSaco;
    kgPorLote.set(loteId, (kgPorLote.get(loteId) ?? 0) + sacos * peso);
  }
  return kgPorLote;
}

export function consumoDasDistribuicoes({
  eventos,
  pesoDoSacoPorSuplemento,
  cabecasPorLote,
  pesoPadraoDoSaco,
}: LeituraDoConsumo): ConsumoAgregado {
  const kgPorLote = kgPorLoteDasDistribuicoes({ eventos, pesoDoSacoPorSuplemento, pesoPadraoDoSaco });
  let kg = 0;
  let cabecasDia = 0;
  for (const [loteId, quilos] of kgPorLote) {
    const cabecas = cabecasPorLote.get(loteId) ?? 0;
    kg += quilos;
    cabecasDia += cabecas * DIAS_DA_JANELA_DA_CONSUMO;
  }
  if (cabecasDia === 0) return null;
  return { kg, cabecasDia, gramasPorCabecaDia: (kg * GRAMAS_POR_KG) / cabecasDia };
}

export type AlvoDoPan = { readonly gramasPorCabecaDia: number; readonly cabecas: number } | null;

export function alvoDoPan(
  itens: ReadonlyArray<{ readonly categoria_id: string; readonly g_cab_dia: number | null }>,
  rebanho: ReadonlyArray<{ readonly categoria_id: string; readonly cabecas: number }>,
): AlvoDoPan {
  const cabecasPorCategoria = new Map(rebanho.map((linha) => [linha.categoria_id, linha.cabecas]));
  let peso = 0;
  let cabecas = 0;
  for (const item of itens) {
    if (item.g_cab_dia === null) continue;
    const quantidade = cabecasPorCategoria.get(item.categoria_id) ?? 0;
    peso += item.g_cab_dia * quantidade;
    cabecas += quantidade;
  }
  if (cabecas === 0) return null;
  return { gramasPorCabecaDia: peso / cabecas, cabecas };
}

export function mortalidadeDosEventos(
  eventos: ReadonlyArray<EventoBruto>,
  cabecasHoje: number,
): { readonly valor: number; readonly base: number } | null {
  const doRebanho = eventos.filter((evento) => textoDoPayload(evento.payload, 'loteId') !== undefined);
  if (doRebanho.length === 0) return null;
  const mortes = eventos.reduce((soma, evento) => soma + (numeroDoPayload(evento.payload, 'cabecas') ?? 0), 0);
  const base = cabecasHoje + mortes;
  return base === 0 ? null : { valor: (mortes / base) * PERCENTUAL, base };
}

type PesagemDoLote = { readonly dia: string; readonly quilos: number; readonly animais: number };

function pesoDaPesagem(payload: unknown): PesagemDoLote | undefined {
  let peso = 0;
  let animais = 0;
  for (const linha of linhasDoPayload(payload)) {
    const quilos = numeroDoPayload(linha, 'pesoMedioKg');
    const quantidade = numeroDoPayload(linha, 'animaisPesados');
    if (quilos === undefined || quantidade === undefined) continue;
    peso += quilos * quantidade;
    animais += quantidade;
  }
  return animais === 0 ? undefined : { dia: '', quilos: peso / animais, animais };
}

function pesagensPorLote(eventos: ReadonlyArray<EventoBruto>): Map<string, PesagemDoLote[]> {
  const porLote = new Map<string, PesagemDoLote[]>();
  for (const evento of eventos) {
    const loteId = textoDoPayload(evento.payload, 'loteId');
    const pesagem = pesoDaPesagem(evento.payload);
    if (loteId === undefined || pesagem === undefined) continue;
    const lista = porLote.get(loteId) ?? [];
    lista.push({ ...pesagem, dia: evento.dia_fato });
    porLote.set(loteId, lista);
  }
  return porLote;
}

function ganhoDaLista(
  lista: ReadonlyArray<PesagemDoLote>,
): { readonly ganho: number; readonly animais: number } | undefined {
  const ordenada = [...lista].sort((a, b) => a.dia.localeCompare(b.dia));
  const primeira = ordenada[0];
  const ultima = ordenada.at(-1);
  if (primeira === undefined || ultima === undefined || primeira.dia === ultima.dia) return undefined;
  const dias = Math.max(
    1,
    Math.round(
      (new Date(`${ultima.dia}T12:00:00Z`).getTime() - new Date(`${primeira.dia}T12:00:00Z`).getTime()) / MS_POR_DIA,
    ),
  );
  return { ganho: ((ultima.quilos - primeira.quilos) / dias) * ultima.animais, animais: ultima.animais };
}

export function gmdDasPesagens(eventos: ReadonlyArray<EventoBruto>): number | null {
  let ganho = 0;
  let pesoDasCabecas = 0;
  for (const lista of pesagensPorLote(eventos).values()) {
    const doLote = ganhoDaLista(lista);
    if (doLote === undefined) continue;
    ganho += doLote.ganho;
    pesoDasCabecas += doLote.animais;
  }
  return pesoDasCabecas === 0 ? null : ganho / pesoDasCabecas;
}

export function abatesEARROBAS(eventos: ReadonlyArray<EventoBruto>): {
  readonly abates: number;
  readonly arrobas: number;
} {
  let abates = 0;
  let carcaça = 0;
  for (const evento of eventos) {
    abates += linhasDoPayload(evento.payload).reduce<number>(
      (soma, linha) => soma + (numeroDoPayload(linha, 'cabecas') ?? 0),
      0,
    );
    carcaça += numeroDoPayload(evento.payload, 'pesoCarcacaKg') ?? 0;
  }
  return { abates, arrobas: carcaça / KG_POR_ARROBA };
}

export function chuvaDosEventos(
  eventos: ReadonlyArray<EventoBruto>,
  ano: number,
): { readonly mm: number; readonly media: number | null } | null {
  const porAno = new Map<number, number>();
  for (const evento of eventos) {
    const bruto: unknown = campo(evento.payload, 'leituras');
    const leituras: ReadonlyArray<unknown> = Array.isArray(bruto) ? bruto : [];
    const milimetros = leituras.reduce<number>(
      (soma, leitura) => soma + (numeroDoPayload(leitura, 'milimetros') ?? 0),
      0,
    );
    const anoDoEvento = Number(evento.dia_fato.split('-')[0]);
    if (!Number.isInteger(anoDoEvento)) continue;
    porAno.set(anoDoEvento, (porAno.get(anoDoEvento) ?? 0) + milimetros);
  }
  if (porAno.size === 0) return null;
  const anteriores = [...porAno].filter(([anoDoEvento]) => anoDoEvento < ano).map(([, total]) => total);
  return {
    mm: porAno.get(ano) ?? 0,
    media: anteriores.length === 0 ? null : anteriores.reduce((soma, total) => soma + total, 0) / anteriores.length,
  };
}

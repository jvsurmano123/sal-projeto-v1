import type { CategoriaDoCalculoDaTelaDeEstoque, InsumoDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';

const MESES_PROJETADOS = 6;
const PESO_PADRAO_DO_SACO = 30;

export type LinhaDoItem = {
  readonly categoria_id: string;
  readonly mes: number;
  readonly g_cab_dia: number | null;
  readonly suplemento_id: string | null;
};

export type LinhaDoRebanho = { readonly categoria_id: string; readonly mes: number; readonly cabecas: number };

export type LinhaDoSuplemento = {
  readonly suplemento_id: string;
  readonly peso_saco_kg: number | null;
  readonly suplemento: { readonly nome: string } | null;
};

export type LinhaDoSaldo = { readonly suplemento_id: string | null; readonly sacos: number | null };

export type LinhaDoCusto = { readonly suplemento_id: string | null; readonly custo_kg: number | null };

export type MesProjetado = {
  readonly numero: number;
  readonly ano: number;
  readonly rotulo: string;
  readonly dias: number;
};

export function mesesProjetados(hojeIso: string): ReadonlyArray<MesProjetado> {
  const ano = Number(hojeIso.slice(0, 4));
  const mes = Number(hojeIso.slice(5, 7));
  return Array.from({ length: MESES_PROJETADOS }, (_, indice) => {
    const data = new Date(Date.UTC(ano, mes - 1 + indice, 1));
    const numero = data.getUTCMonth() + 1;
    const anoDoMes = data.getUTCFullYear();
    const dias = new Date(Date.UTC(anoDoMes, numero, 0)).getUTCDate();
    const rotulo = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' }).format(data).replace('.', '');
    return { numero, ano: anoDoMes, rotulo, dias };
  });
}

function isoDoMes(mes: MesProjetado): string {
  return `${String(mes.ano)}-${String(mes.numero).padStart(2, '0')}-01`;
}

function diasAntes(iso: string, dias: number): string {
  const data = new Date(`${iso}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() - dias);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(data);
}

function rotuloDaData(iso: string): string {
  const hoje = new Date(`${iso}T12:00:00Z`);
  const rotulo = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(hoje);
  return iso.length === 10 ? rotulo : iso;
}

function somarDias(iso: string, dias: number): string {
  const data = new Date(`${iso}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(data);
}

function situacaoDaCompra(dataIso: string, hojeIso: string): 'ok' | 'warning' | 'danger' {
  if (dataIso <= somarDias(hojeIso, 7)) return 'danger';
  if (dataIso <= somarDias(hojeIso, 30)) return 'warning';
  return 'ok';
}

type InsumoEmProjecao = {
  readonly id: string;
  readonly nome: string;
  readonly precoPorT: number;
  readonly saldoHojeKg: number;
  readonly necessidadeKg: ReadonlyArray<number | null>;
  readonly compra: {
    readonly dataIso: string;
    readonly rotuloDaData: string;
    readonly detalhe: string;
    readonly situacao: 'ok' | 'warning' | 'danger';
  };
  readonly calculo: {
    readonly mes: string;
    readonly categorias: ReadonlyArray<CategoriaDoCalculoDaTelaDeEstoque>;
  } | null;
};

type Necessidade = {
  readonly suplementoId: string;
  readonly nome: string;
  readonly saldoKg: number;
  readonly precoPorT: number;
  readonly porMes: ReadonlyArray<number>;
  readonly calculo: ReadonlyArray<CategoriaDoCalculoDaTelaDeEstoque>;
};

type EntradaDasNecessidades = {
  readonly itens: ReadonlyArray<LinhaDoItem>;
  readonly rebanho: ReadonlyArray<LinhaDoRebanho>;
  readonly suplementos: ReadonlyArray<LinhaDoSuplemento>;
  readonly saldos: ReadonlyArray<LinhaDoSaldo>;
  readonly custos: ReadonlyArray<LinhaDoCusto>;
  readonly nomesDasCategorias: ReadonlyMap<string, string>;
  readonly meses: ReadonlyArray<MesProjetado>;
};

type SaldoEPrecos = {
  readonly saldoKg: ReadonlyMap<string, number>;
  readonly custoPorKg: ReadonlyMap<string, number>;
};

function saldoEPrecos({ saldos, suplementos, custos }: EntradaDasNecessidades): SaldoEPrecos {
  const pesoDoSaco = new Map(
    suplementos.map((linha) => [linha.suplemento_id, linha.peso_saco_kg ?? PESO_PADRAO_DO_SACO]),
  );
  const saldoKg = new Map<string, number>();
  for (const saldo of saldos) {
    if (saldo.suplemento_id === null) continue;
    const peso = pesoDoSaco.get(saldo.suplemento_id) ?? PESO_PADRAO_DO_SACO;
    saldoKg.set(saldo.suplemento_id, (saldoKg.get(saldo.suplemento_id) ?? 0) + (saldo.sacos ?? 0) * peso);
  }
  const custoPorKg = new Map(
    custos.flatMap((linha) =>
      linha.suplemento_id === null || linha.custo_kg === null ? [] : [[linha.suplemento_id, linha.custo_kg]],
    ),
  );
  return { saldoKg, custoPorKg };
}

type Acumulado = { readonly porMes: number[]; readonly calculo: CategoriaDoCalculoDaTelaDeEstoque[] };

type ContextoDoItem = {
  readonly cabecas: ReadonlyMap<string, number>;
  readonly mesesIndexados: ReadonlyMap<number, number>;
  readonly meses: ReadonlyArray<MesProjetado>;
  readonly nomesDasCategorias: ReadonlyMap<string, string>;
};

type ItemValido = {
  readonly indice: number;
  readonly quantidade: number;
  readonly gramas: number;
  readonly id: string;
};

function itemValido(item: LinhaDoItem, contexto: ContextoDoItem): ItemValido | undefined {
  const indice = contexto.mesesIndexados.get(item.mes);
  if (indice === undefined || item.g_cab_dia === null || item.suplemento_id === null) return undefined;
  const quantidade = contexto.cabecas.get(`${item.categoria_id}:${String(item.mes)}`) ?? 0;
  return quantidade === 0 ? undefined : { indice, quantidade, gramas: item.g_cab_dia, id: item.suplemento_id };
}

function acrescentarItem(porSuplemento: Map<string, Acumulado>, item: LinhaDoItem, contexto: ContextoDoItem): void {
  const valido = itemValido(item, contexto);
  if (valido === undefined) return;
  const mes = contexto.meses[valido.indice];
  const kg = (valido.gramas / 1000) * valido.quantidade * (mes?.dias ?? 30);
  const registro = porSuplemento.get(valido.id) ?? {
    porMes: Array.from({ length: contexto.meses.length }, () => 0),
    calculo: [],
  };
  registro.porMes[valido.indice] = (registro.porMes[valido.indice] ?? 0) + kg;
  registro.calculo.push({
    categoria: contexto.nomesDasCategorias.get(item.categoria_id) ?? item.categoria_id,
    cabecas: valido.quantidade,
    gramasPorCabecaDia: valido.gramas,
    kg,
  });
  porSuplemento.set(valido.id, registro);
}

export function montarNecessidades(entrada: EntradaDasNecessidades): readonly Necessidade[] {
  const { saldoKg, custoPorKg } = saldoEPrecos(entrada);
  const contexto: ContextoDoItem = {
    cabecas: new Map(entrada.rebanho.map((linha) => [`${linha.categoria_id}:${String(linha.mes)}`, linha.cabecas])),
    mesesIndexados: new Map(entrada.meses.map((mes, indice) => [mes.numero, indice])),
    meses: entrada.meses,
    nomesDasCategorias: entrada.nomesDasCategorias,
  };
  const porSuplemento = new Map<string, Acumulado>();
  for (const item of entrada.itens) acrescentarItem(porSuplemento, item, contexto);
  return [...porSuplemento].map(([id, registro]) => ({
    suplementoId: id,
    nome: entrada.suplementos.find((linha) => linha.suplemento_id === id)?.suplemento?.nome ?? 'suplemento',
    saldoKg: saldoKg.get(id) ?? 0,
    precoPorT: (custoPorKg.get(id) ?? 0) * 1000,
    porMes: registro.porMes,
    calculo: registro.calculo.filter((linha) => linha.kg > 0),
  }));
}

type PedidoDeCompra = {
  readonly necessidade: Necessidade;
  readonly meses: ReadonlyArray<MesProjetado>;
  readonly hojeIso: string;
  readonly prazoDias: number;
};

function compraDaNecessidade({
  necessidade,
  meses,
  hojeIso,
  prazoDias,
}: PedidoDeCompra): InsumoEmProjecao['compra'] | null {
  let acumulado = 0;
  for (const [indice, kg] of necessidade.porMes.entries()) {
    acumulado += kg;
    if (acumulado <= necessidade.saldoKg) continue;
    const mes = meses[indice];
    if (mes === undefined) return null;
    const dataIso = diasAntes(isoDoMes(mes), prazoDias);
    return {
      dataIso,
      rotuloDaData: rotuloDaData(dataIso),
      detalhe: `${(acumulado - necessidade.saldoKg).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg`,
      situacao: situacaoDaCompra(dataIso, hojeIso),
    };
  }
  return null;
}

type EntradaDosInsumos = {
  readonly necessidades: readonly Necessidade[];
  readonly meses: ReadonlyArray<MesProjetado>;
  readonly hojeIso: string;
  readonly prazoDias: number;
};

function compraDaTela(entrada: EntradaDosInsumos, necessidade: Necessidade): InsumoEmProjecao['compra'] {
  const encontrada = compraDaNecessidade({ ...entrada, necessidade });
  if (encontrada !== null) return encontrada;
  const ultimoMes = entrada.meses.at(-1);
  return {
    dataIso: ultimoMes === undefined ? entrada.hojeIso : isoDoMes(ultimoMes),
    rotuloDaData: ultimoMes === undefined ? entrada.hojeIso : isoDoMes(ultimoMes).slice(8, 10),
    detalhe: 'saldo cobre a janela',
    situacao: 'ok',
  };
}

function calculoDaTela(meses: ReadonlyArray<MesProjetado>, necessidade: Necessidade) {
  const indice = necessidade.porMes.findIndex((kg) => kg > 0);
  const mes = meses[indice];
  return mes === undefined
    ? null
    : { mes: mes.rotulo, categorias: necessidade.calculo.filter((linha) => linha.kg > 0).slice(0, 6) };
}

export function calcularInsumos(entrada: EntradaDosInsumos): InsumoDaProjecaoDaTelaDeEstoque[] {
  return entrada.necessidades.map((necessidade) => ({
    id: necessidade.suplementoId,
    nome: necessidade.nome,
    precoPorT: necessidade.precoPorT,
    saldoHojeKg: necessidade.saldoKg,
    necessidadeKg: necessidade.porMes.map((kg) => (kg === 0 ? null : kg)),
    compra: compraDaTela(entrada, necessidade),
    calculo: calculoDaTela(entrada.meses, necessidade),
  }));
}

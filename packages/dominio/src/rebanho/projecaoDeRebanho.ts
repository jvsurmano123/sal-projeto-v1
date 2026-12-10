import { CATEGORIAS_ANIMAIS, type CategoriaAnimal } from './categoriaAnimal.ts';

const MESES_NO_ANO = 12;
const MES_DA_DESMAMA = 2;
const MES_DO_DESCARTE = 4;
const PORCENTAGEM = 100;
const METADE = 2;
const CASAS_DECIMAIS = 10;

export type IndicesDaProjecao = {
  readonly natalidade: number;
  readonly mortalidadeBezerros: number;
  readonly mortalidadeAdultos: number;
  readonly desmama: number;
  readonly descarte: number;
  readonly compras: number;
  readonly vendas: number;
};

export type EventoDoHistoricoDaProjecao = {
  readonly tipo: string;
  readonly diaFato: string;
  readonly payload: unknown;
};

export type MovimentoDaProjecao = {
  readonly mes: number;
  readonly tipo: 'compra' | 'venda' | 'abate';
  readonly categoria: CategoriaAnimal;
  readonly cabecas: number;
};

export type RebanhoPorCategoria = Readonly<Partial<Record<CategoriaAnimal, number>>>;
export type ProjecaoCalculada = {
  readonly meses: ReadonlyArray<RebanhoPorCategoria>;
  readonly indices: IndicesDaProjecao;
};

type TotaisDoHistorico = {
  readonly nascimentos: number;
  readonly mortesBezerros: number;
  readonly mortesAdultos: number;
  readonly desmamados: number;
  readonly descartadas: number;
  readonly compras: number;
  readonly vendas: number;
};

const BEZERROS: ReadonlySet<string> = new Set([
  'bezerro_mamando',
  'bezerra_mamando',
  'bezerro_desmamado',
  'bezerra_desmamada',
]);

const VACAS: ReadonlySet<string> = new Set([
  'vaca_solteira',
  'vaca_prenhe',
  'vaca_com_cria',
  'primipara',
  'vaca_descarte',
]);

const ENVELHECEM: ReadonlyArray<readonly [CategoriaAnimal, CategoriaAnimal]> = [
  ['bezerro_desmamado', 'garrote'],
  ['bezerra_desmamada', 'novilha'],
  ['garrote', 'boi_magro'],
  ['novilha', 'novilha_erada'],
  ['boi_magro', 'boi_terminacao'],
];

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

function objeto(valor: unknown): Record<string, unknown> | undefined {
  return ehObjeto(valor) ? valor : undefined;
}

function numero(valor: unknown): number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? valor : 0;
}

function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' ? valor : undefined;
}

function lista(valor: unknown): ReadonlyArray<unknown> {
  return Array.isArray(valor) ? valor : [];
}

function linhas(payload: unknown): ReadonlyArray<unknown> {
  return lista(objeto(payload)?.['linhas']);
}

function cabecasDasLinhas(payload: unknown): number {
  return linhas(payload).reduce<number>((total, linha) => total + numero(objeto(linha)?.['cabecas']), 0);
}

function categoriaDaLinha(linha: unknown): string | undefined {
  return texto(objeto(linha)?.['categoriaId']) ?? texto(objeto(linha)?.['categoriaParaId']);
}

function ehVaca(categoria: string | undefined): boolean {
  return categoria !== undefined && VACAS.has(categoria);
}

function ehBezerro(categoria: string | undefined): boolean {
  return categoria !== undefined && BEZERROS.has(categoria);
}

function somarMortes(
  evento: EventoDoHistoricoDaProjecao,
  totais: { bezerros: number; adultos: number },
): { bezerros: number; adultos: number } {
  const payload = objeto(evento.payload);
  const cabecas = numero(payload?.['cabecas']);
  const categoria = texto(payload?.['categoriaId']);
  return ehBezerro(categoria)
    ? { ...totais, bezerros: totais.bezerros + cabecas }
    : { ...totais, adultos: totais.adultos + cabecas };
}

function somarVenda(
  evento: EventoDoHistoricoDaProjecao,
  totais: { descartadas: number; vendas: number },
): { descartadas: number; vendas: number } {
  let descartadas = totais.descartadas;
  for (const linha of linhas(evento.payload)) {
    const cabecas = numero(objeto(linha)?.['cabecas']);
    if (ehVaca(categoriaDaLinha(linha))) descartadas += cabecas;
  }
  return { descartadas, vendas: totais.vendas + cabecasDasLinhas(evento.payload) };
}

function totaisDosEventos(eventos: ReadonlyArray<EventoDoHistoricoDaProjecao>): TotaisDoHistorico {
  let totais = {
    nascimentos: 0,
    mortesBezerros: 0,
    mortesAdultos: 0,
    desmamados: 0,
    descartadas: 0,
    compras: 0,
    vendas: 0,
  };
  for (const evento of eventos) {
    if (evento.tipo === 'nascimento')
      totais = { ...totais, nascimentos: totais.nascimentos + cabecasDasLinhas(evento.payload) };
    if (evento.tipo === 'morte') {
      const mortes = somarMortes(evento, { bezerros: totais.mortesBezerros, adultos: totais.mortesAdultos });
      totais = { ...totais, mortesBezerros: mortes.bezerros, mortesAdultos: mortes.adultos };
    }
    if (evento.tipo === 'desmama')
      totais = { ...totais, desmamados: totais.desmamados + cabecasDasLinhas(evento.payload) };
    if (evento.tipo === 'compra') totais = { ...totais, compras: totais.compras + cabecasDasLinhas(evento.payload) };
    if (evento.tipo === 'venda' || evento.tipo === 'abate') {
      const vendas = somarVenda(evento, { descartadas: totais.descartadas, vendas: totais.vendas });
      totais = { ...totais, descartadas: vendas.descartadas, vendas: vendas.vendas };
    }
  }
  return totais;
}

function percentual(parte: number, base: number): number {
  return base === 0 ? 0 : Math.round((parte / base) * PORCENTAGEM * CASAS_DECIMAIS) / CASAS_DECIMAIS;
}

function totalDoRebanho(rebanho: RebanhoPorCategoria, filtro: (categoria: CategoriaAnimal) => boolean): number {
  return CATEGORIAS_ANIMAIS.reduce(
    (total, categoria) => (filtro(categoria) ? total + (rebanho[categoria] ?? 0) : total),
    0,
  );
}

export function indicesDoHistorico(entrada: {
  readonly eventos: ReadonlyArray<EventoDoHistoricoDaProjecao>;
  readonly rebanhoAtual: RebanhoPorCategoria;
}): IndicesDaProjecao {
  const totais = totaisDosEventos(entrada.eventos);
  const vacas = totalDoRebanho(entrada.rebanhoAtual, (categoria) => VACAS.has(categoria));
  const bezerros = totalDoRebanho(entrada.rebanhoAtual, (categoria) => BEZERROS.has(categoria));
  const adultos = totalDoRebanho(entrada.rebanhoAtual, (categoria) => !BEZERROS.has(categoria));
  return {
    natalidade: percentual(totais.nascimentos, vacas),
    mortalidadeBezerros: percentual(totais.mortesBezerros, bezerros),
    mortalidadeAdultos: percentual(totais.mortesAdultos, adultos),
    desmama: percentual(totais.desmamados, totais.nascimentos),
    descarte: percentual(totais.descartadas, vacas),
    compras: totais.compras,
    vendas: totais.vendas,
  };
}

function somar(rebanho: RebanhoPorCategoria, categoria: CategoriaAnimal, cabecas: number): RebanhoPorCategoria {
  return { ...rebanho, [categoria]: Math.max(0, (rebanho[categoria] ?? 0) + cabecas) };
}

function mover(
  rebanho: RebanhoPorCategoria,
  movimento: { readonly de: CategoriaAnimal; readonly para: CategoriaAnimal; readonly cabecas: number },
): RebanhoPorCategoria {
  const copia = somar(rebanho, movimento.de, -movimento.cabecas);
  return somar(copia, movimento.para, Math.min(movimento.cabecas, rebanho[movimento.de] ?? 0));
}

function aplicarMovimentos(rebanho: RebanhoPorCategoria, movimentos: ReadonlyArray<MovimentoDaProjecao>, mes: number) {
  return movimentos
    .filter((movimento) => movimento.mes === mes)
    .reduce(
      (atual, movimento) =>
        somar(atual, movimento.categoria, movimento.tipo === 'compra' ? movimento.cabecas : -movimento.cabecas),
      rebanho,
    );
}

function aplicarMortes(rebanho: RebanhoPorCategoria, indices: IndicesDaProjecao) {
  return CATEGORIAS_ANIMAIS.reduce((atual, categoria) => {
    const cabecas = atual[categoria] ?? 0;
    const taxa = BEZERROS.has(categoria) ? indices.mortalidadeBezerros : indices.mortalidadeAdultos;
    return somar(atual, categoria, -Math.min(cabecas, Math.round((cabecas * taxa) / PORCENTAGEM / MESES_NO_ANO)));
  }, rebanho);
}

function aplicarNascimentos(rebanho: RebanhoPorCategoria, indices: IndicesDaProjecao) {
  const vacas = totalDoRebanho(rebanho, (categoria) => VACAS.has(categoria));
  const nascimentos = Math.round((vacas * indices.natalidade) / PORCENTAGEM);
  const femeas = Math.round(nascimentos / METADE);
  const machos = nascimentos - femeas;
  return somar(somar(rebanho, 'bezerro_mamando', machos), 'bezerra_mamando', femeas);
}

function aplicarDesmama(rebanho: RebanhoPorCategoria) {
  const machos = mover(rebanho, {
    de: 'bezerro_mamando',
    para: 'bezerro_desmamado',
    cabecas: rebanho.bezerro_mamando ?? 0,
  });
  return mover(machos, {
    de: 'bezerra_mamando',
    para: 'bezerra_desmamada',
    cabecas: rebanho.bezerra_mamando ?? 0,
  });
}

function aplicarDescarte(rebanho: RebanhoPorCategoria, indices: IndicesDaProjecao) {
  return CATEGORIAS_ANIMAIS.reduce((atual, categoria) => {
    if (!VACAS.has(categoria) || categoria === 'vaca_descarte') return atual;
    const cabecas = Math.round(((atual[categoria] ?? 0) * indices.descarte) / PORCENTAGEM);
    return mover(atual, { de: categoria, para: 'vaca_descarte', cabecas });
  }, rebanho);
}

function aplicarEnvelhecimento(rebanho: RebanhoPorCategoria) {
  const origem = rebanho;
  return ENVELHECEM.reduce((atual, [de, para]) => mover(atual, { de, para, cabecas: origem[de] ?? 0 }), rebanho);
}

export function projetarRebanho(entrada: {
  readonly rebanhoAtual: RebanhoPorCategoria;
  readonly indices: IndicesDaProjecao;
  readonly movimentos: ReadonlyArray<MovimentoDaProjecao>;
  readonly mesInicial: number;
}): ProjecaoCalculada {
  const meses: RebanhoPorCategoria[] = Array.from({ length: MESES_NO_ANO }, () => ({}));
  let atual: RebanhoPorCategoria = entrada.rebanhoAtual;
  for (let mes = entrada.mesInicial; mes < MESES_NO_ANO; mes += 1) {
    atual = aplicarMovimentos(atual, entrada.movimentos, mes);
    if (mes === 0) atual = aplicarNascimentos(atual, entrada.indices);
    if (mes === MES_DA_DESMAMA) atual = aplicarDesmama(atual);
    if (mes === MES_DO_DESCARTE) atual = aplicarDescarte(aplicarEnvelhecimento(atual), entrada.indices);
    atual = aplicarMortes(atual, entrada.indices);
    meses[mes] = atual;
  }
  return { meses, indices: entrada.indices };
}

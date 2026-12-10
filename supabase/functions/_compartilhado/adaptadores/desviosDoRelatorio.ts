import { animaisDiaDoLoteNaEpoca, calcularDesvioDoLote, type EventoDaEpoca } from '@central/dominio';
import type { Cadastro } from './cadastroDoRelatorio.ts';
import type { LinhaDeDesvioDoLote, LinhaDoRelatorio } from './pdf-da-entrega/relatorioDoHistorico.ts';

export type Evento = {
  readonly id: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly situacao: string;
  readonly payload: unknown;
};

function texto(payload: unknown, nome: string): string | null {
  if (typeof payload !== 'object' || payload === null || !(nome in payload)) return null;
  const valor: unknown = Reflect.get(payload, nome);
  return typeof valor === 'string' ? valor : null;
}

type GrupoDeLote = {
  linhas: LinhaDoRelatorio[];
  esperadoSacos: number;
  realizadoSacos: number;
  metaG: number | null;
  entregueKg: number;
};

type EventoDaLinha = {
  readonly evento: Evento;
  readonly linha: LinhaDoRelatorio;
  readonly cadastro: Cadastro;
};

function valorOuZero(valor: number | null | undefined): number {
  return typeof valor === 'number' ? valor : 0;
}

function metaDoGrupo(grupo: GrupoDeLote, suplemento: { readonly metaG: number } | undefined): number | null {
  if (grupo.metaG !== null) return grupo.metaG;
  return suplemento?.metaG ?? null;
}

function acrescentarNoGrupo(grupo: GrupoDeLote, eventoDaLinha: EventoDaLinha): GrupoDeLote {
  const suplemento = eventoDaLinha.cadastro.suplementos.get(texto(eventoDaLinha.evento.payload, 'suplementoId') ?? '');
  const peso = suplemento?.pesoKg ?? eventoDaLinha.cadastro.pesoDoSacoKg;
  return {
    ...grupo,
    linhas: [...grupo.linhas, eventoDaLinha.linha],
    esperadoSacos: grupo.esperadoSacos + valorOuZero(eventoDaLinha.linha.esperadoSacos),
    realizadoSacos: grupo.realizadoSacos + valorOuZero(eventoDaLinha.linha.realizadoSacos),
    metaG: metaDoGrupo(grupo, suplemento),
    entregueKg: peso === null ? grupo.entregueKg : grupo.entregueKg + eventoDaLinha.linha.sacos * peso,
  };
}

function gruposPorLote(
  eventos: ReadonlyArray<Evento>,
  linhas: ReadonlyArray<LinhaDoRelatorio>,
  cadastro: Cadastro,
): ReadonlyMap<string, GrupoDeLote> {
  const porLote = new Map<string, GrupoDeLote>();
  eventos.forEach((evento, indice) => {
    const loteId = texto(evento.payload, 'loteId');
    const linha = linhas[indice];
    if (loteId === null || linha === undefined) return;
    const atual: GrupoDeLote = porLote.get(loteId) ?? {
      linhas: [],
      esperadoSacos: 0,
      realizadoSacos: 0,
      metaG: null,
      entregueKg: 0,
    };
    porLote.set(loteId, acrescentarNoGrupo(atual, { evento, linha, cadastro }));
  });
  return porLote;
}

function animaisDiaDoLote(
  lote: { readonly cabecas: number; readonly criadoEm: string | null },
  entrada: {
    readonly loteId: string;
    readonly eventosDoRebanho: ReadonlyArray<EventoDaEpoca>;
    readonly cadastro: Cadastro;
    readonly inicio: string;
    readonly fim: string;
  },
): number | null {
  const calculado = animaisDiaDoLoteNaEpoca({
    lote: { id: entrada.loteId, cabecasAtuais: lote.cabecas, criadoEm: lote.criadoEm },
    eventos: entrada.eventosDoRebanho,
    lotesExistentes: [...entrada.cadastro.lotes.keys()],
    inicio: entrada.inicio,
    fim: entrada.fim,
  });
  return calculado.ok ? calculado.valor : null;
}

function diasDoPeriodo(inicio: string, fim: string): number {
  const de = new Date(`${inicio}T00:00:00Z`).getTime();
  const ate = new Date(`${fim}T23:59:59Z`).getTime();
  return Math.max(1, Math.ceil((ate - de) / 86_400_000));
}

function linhaDoDesvio(fonte: {
  readonly primeira: LinhaDoRelatorio;
  readonly lote: { readonly nome: string; readonly cabecas: number };
  readonly entrada: { readonly dias: number };
  readonly calculado: {
    readonly esperadoG: number;
    readonly realizadoG: number;
    readonly desvio: LinhaDeDesvioDoLote['desvio'];
  };
}): LinhaDeDesvioDoLote {
  return {
    retiro: fonte.primeira.retiro,
    pasto: fonte.primeira.pasto,
    lote: fonte.lote.nome,
    cabecas: fonte.lote.cabecas,
    dias: fonte.entrada.dias,
    esperadoG: fonte.calculado.esperadoG,
    realizadoG: fonte.calculado.realizadoG,
    desvio: fonte.calculado.desvio,
  };
}

function desvioDoGrupo(entrada: {
  readonly loteId: string;
  readonly grupo: GrupoDeLote;
  readonly cadastro: Cadastro;
  readonly eventosDoRebanho: ReadonlyArray<EventoDaEpoca>;
  readonly inicio: string;
  readonly fim: string;
  readonly dias: number;
}): LinhaDeDesvioDoLote | null {
  const lote = entrada.cadastro.lotes.get(entrada.loteId);
  const primeira = entrada.grupo.linhas[0];
  if (lote === undefined || primeira === undefined || entrada.grupo.metaG === null) return null;
  const animaisDia = animaisDiaDoLote(lote, entrada) ?? 0;
  if (animaisDia <= 0) return null;
  const calculado = calcularDesvioDoLote({
    metaG: entrada.grupo.metaG,
    animaisDia,
    entregueKg: entrada.grupo.entregueKg,
  });
  return calculado === null ? null : linhaDoDesvio({ primeira, lote, entrada, calculado });
}

export function desviosDosLotes(entrada: {
  readonly eventos: ReadonlyArray<Evento>;
  readonly eventosDoRebanho: ReadonlyArray<EventoDaEpoca>;
  readonly linhas: ReadonlyArray<LinhaDoRelatorio>;
  readonly cadastro: Cadastro;
  readonly inicio: string;
  readonly fim: string;
}): ReadonlyArray<LinhaDeDesvioDoLote> {
  const dias = diasDoPeriodo(entrada.inicio, entrada.fim);
  return [...gruposPorLote(entrada.eventos, entrada.linhas, entrada.cadastro).entries()].flatMap(([loteId, grupo]) => {
    const desvio = desvioDoGrupo({
      loteId,
      grupo,
      cadastro: entrada.cadastro,
      eventosDoRebanho: entrada.eventosDoRebanho,
      inicio: entrada.inicio,
      fim: entrada.fim,
      dias,
    });
    return desvio === null ? [] : [desvio];
  });
}

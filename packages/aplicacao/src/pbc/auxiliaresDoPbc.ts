import type { EntregaRecebidaDaTelaDeVisao } from '../pagina-do-cliente/index.ts';
import { alvoDoPan, consumoDasDistribuicoes } from './agregadosDoPbc.ts';

export const PESO_PADRAO_DO_SACO = 30;

const DIAS_DO_PERIODO_DO_PBC = 90;
const PERCENTUAL_MAXIMO = 100;
const GRAMAS_POR_KG = 1000;

export type BaseDoPbc = {
  readonly hojeIso: string;
  readonly ano: number;
  readonly mes: number;
  readonly inicio90: string;
  readonly fazenda: LinhaDaFazenda;
  readonly consultora: string;
  readonly categorias: ReadonlyArray<{ readonly codigo: string; readonly nome: string }>;
  readonly versaoDoPan: string | null;
  readonly distribuicoes: ReadonlyArray<{
    readonly tipo: string;
    readonly dia_fato: string;
    readonly payload: unknown;
  }>;
  readonly rebanhoEventos: ReadonlyArray<{
    readonly tipo: string;
    readonly dia_fato: string;
    readonly payload: unknown;
  }>;
  readonly acoes: ReadonlyArray<LinhaDaAcao>;
  readonly alertas: ReadonlyArray<{ readonly gravidade: string; readonly situacao: string }>;
  readonly entregas: ReadonlyArray<LinhaDaEntrega>;
  readonly aparelhos: ReadonlyArray<{ readonly pendentes: number }>;
  readonly reais: boolean;
};

export type LinhaDaFazenda = {
  readonly nome: string;
  readonly cliente_id: string;
  readonly cliente: { readonly nome: string } | null;
};

export type LinhaDaAcao = { readonly prazo: string; readonly situacao: string };

export type LinhaDaEntrega = {
  readonly entregue_em: string;
  readonly documento_versao: {
    readonly numero: number;
    readonly documento: { readonly tipo: string; readonly ano: number | null } | null;
  } | null;
};

const NOMES_DAS_ENTREGAS: Readonly<Record<string, string>> = {
  pan: 'PAN',
  carga_suporte: 'Carga suporte',
  planejamento_alimentar: 'Planejamento alimentar',
  calendario_sanitario: 'Calendário sanitário',
  tratos: 'Tratos culturais',
};

export function diasAntes(hojeIso: string, dias: number): string {
  const data = new Date(`${hojeIso}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() - dias);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(data);
}

function mesEDiaDaEntrega(entregueEm: string): { readonly mes: string; readonly dia: string } {
  const [, mes = '', dia = ''] = (entregueEm.split('T')[0] ?? '').split('-');
  return { mes, dia };
}

export function rotuloDaEntrega(linha: LinhaDaEntrega): EntregaRecebidaDaTelaDeVisao | undefined {
  const versao = linha.documento_versao;
  if (versao === null || versao.documento === null) return undefined;
  const nome = NOMES_DAS_ENTREGAS[versao.documento.tipo] ?? versao.documento.tipo;
  const ano = versao.documento.ano === null ? '' : ` ${String(versao.documento.ano)}`;
  const { mes, dia } = mesEDiaDaEntrega(linha.entregue_em);
  return { titulo: `${nome}${ano} · v${String(versao.numero)}`, marca: `Entregue ${dia}/${mes}`, tom: 'info' };
}

export function percentual(valor: number): number {
  return Math.max(0, Math.min(PERCENTUAL_MAXIMO, Math.round(valor)));
}

export function custoDoPeriodo(
  custos: ReadonlyArray<{ readonly suplemento_id: string | null; readonly custo_kg: number | null }>,
  consumo: ReturnType<typeof consumoDasDistribuicoes>,
  alvo: ReturnType<typeof alvoDoPan>,
): { readonly real: number; readonly planejado: number; readonly total: number } | null {
  if (consumo === null || alvo === null) return null;
  const porSuplemento = new Map(
    custos.flatMap((linha) =>
      linha.suplemento_id === null || linha.custo_kg === null ? [] : [[linha.suplemento_id, linha.custo_kg]],
    ),
  );
  const media = [...porSuplemento.values()];
  if (media.length === 0) return null;
  const custoPorKg = media.reduce((soma, valor) => soma + valor, 0) / media.length;
  return {
    real: (consumo.kg * custoPorKg) / consumo.cabecasDia,
    planejado: (alvo.gramasPorCabecaDia / GRAMAS_POR_KG) * custoPorKg,
    total: consumo.kg * custoPorKg,
  };
}

const CHAVES_DA_BASE = [
  'fazenda',
  'consultora',
  'categorias',
  'versaoDoPan',
  'distribuicoes',
  'rebanhoEventos',
  'acoes',
  'alertas',
  'entregas',
  'aparelhos',
  'reais',
] as const;

type BaseDaRpcDoPbc = Omit<BaseDoPbc, 'hojeIso' | 'ano' | 'mes' | 'inicio90'>;

function ehBaseDaRpcDoPbc(valor: unknown): valor is BaseDaRpcDoPbc {
  if (typeof valor !== 'object' || valor === null) return false;
  return CHAVES_DA_BASE.every((chave) => Reflect.get(valor, chave) !== undefined);
}

export function baseDoPbcDaRpc(valor: unknown, hojeIso: string): BaseDoPbc | undefined {
  if (!ehBaseDaRpcDoPbc(valor)) return undefined;
  const [ano = '', mes = ''] = hojeIso.split('-');
  return {
    fazenda: valor.fazenda,
    consultora: valor.consultora,
    categorias: valor.categorias,
    versaoDoPan: valor.versaoDoPan,
    distribuicoes: valor.distribuicoes,
    rebanhoEventos: valor.rebanhoEventos,
    acoes: valor.acoes,
    alertas: valor.alertas,
    entregas: valor.entregas,
    aparelhos: valor.aparelhos,
    reais: valor.reais,
    hojeIso,
    ano: Number(ano),
    mes: Number(mes),
    inicio90: diasAntes(hojeIso, DIAS_DO_PERIODO_DO_PBC),
  };
}

import type { EntregaRecebidaDaTelaDeVisao, FalhaDeConexao, Relogio } from '@central/aplicacao';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { alvoDoPan, consumoDasDistribuicoes } from './agregadosDoPbc.ts';

export const PESO_PADRAO_DO_SACO = 30;

export function nomeDoObjeto(valor: unknown): string | undefined {
  if (typeof valor !== 'object' || valor === null || !('nome' in valor)) return undefined;
  const nome: unknown = Reflect.get(valor, 'nome');
  return typeof nome === 'string' && nome !== '' ? nome : undefined;
}

export function falhaDaPrimeiraResposta(
  respostas: ReadonlyArray<{ readonly error: unknown; readonly status: number }>,
): FalhaDeConexao | undefined {
  const comErro = respostas.find((resposta) => resposta.error !== null && resposta.error !== undefined);
  return comErro === undefined ? undefined : falhaDaConsulta(comErro.status);
}

export type DependenciasDoPbc = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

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

export const TIPOS_DO_REBANHO = [
  'nascimento',
  'morte',
  'pesagem',
  'desmama',
  'mudanca_categoria',
  'transferencia',
  'compra',
  'venda',
  'abate',
];

export type LinhaDaFazenda = {
  readonly nome: string;
  readonly cliente_id: string;
  readonly cliente: { readonly nome: string } | null;
};

export type LinhaDoDocumento = { readonly versao_publicada_id: string | null };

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

export function rotuloDaEntrega(linha: LinhaDaEntrega): EntregaRecebidaDaTelaDeVisao | undefined {
  const versao = linha.documento_versao;
  if (versao === null || versao.documento === null) return undefined;
  const nome = NOMES_DAS_ENTREGAS[versao.documento.tipo] ?? versao.documento.tipo;
  const ano = versao.documento.ano === null ? '' : ` ${String(versao.documento.ano)}`;
  const dia = linha.entregue_em.slice(8, 10);
  const mes = linha.entregue_em.slice(5, 7);
  return { titulo: `${nome}${ano} · v${String(versao.numero)}`, marca: `Entregue ${dia}/${mes}`, tom: 'info' };
}

export function percentual(valor: number): number {
  return Math.max(0, Math.min(100, Math.round(valor)));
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
    planejado: (alvo.gramasPorCabecaDia / 1000) * custoPorKg,
    total: consumo.kg * custoPorKg,
  };
}

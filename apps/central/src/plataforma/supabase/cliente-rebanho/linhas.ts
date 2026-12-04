import { contarDiasEntre, criarDiaDaFazenda } from '@central/dominio';
import { lerRegistro } from './payloadDoEvento.ts';

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;

export type LinhaDaCategoriaAnimal = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly ua_referencia: number | null;
  readonly padrao_versao: { readonly estado: string; readonly numero: number } | null;
};

export type LinhaDaRaca = { readonly nome: string };

export type LinhaDaComposicaoDoLote = {
  readonly cabecas: number;
  readonly sexo: string | null;
  readonly era: string;
  readonly peso_medio_kg: number | null;
  readonly peso_data: string | null;
  readonly peso_estimado: boolean;
  readonly categoria_animal: LinhaDaCategoriaAnimal | null;
  readonly raca_fazenda: LinhaDaRaca | null;
  readonly raca: LinhaDaRaca | null;
};

export type LinhaDoCochoDoLote = {
  readonly categorias_atendidas: ReadonlyArray<string>;
  readonly cocho: { readonly nome: string } | null;
  readonly suplemento_id: string;
};

export type LinhaDoSuplementoDoRebanho = {
  readonly id: string;
  readonly nome: string;
  readonly consumo_referencia_g: number | null;
};

export type LinhaDoLoteDaPagina = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly local_tipo: string;
  readonly local_id: string;
  readonly situacao: string;
  readonly criado_em: string;
  readonly lote_composicao: ReadonlyArray<LinhaDaComposicaoDoLote>;
  readonly lote_cocho: ReadonlyArray<LinhaDoCochoDoLote>;
};

export type LinhaDoPastoDaPagina = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: { readonly nome: string } | null;
};

export type LinhaDoLoteParaCadastro = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly local_tipo: string;
  readonly local_id: string;
};

export const COLUNAS_DO_LOTE_DA_PAGINA = `id, codigo, nome, local_tipo, local_id, situacao, criado_em,
  lote_composicao (cabecas, sexo, era, peso_medio_kg, peso_data, peso_estimado,
    categoria_animal (id, codigo, nome, ua_referencia, padrao_versao (estado, numero)),
    raca_fazenda (nome), raca (nome)),
  lote_cocho (categorias_atendidas, cocho (nome), suplemento_id)`;

export function formatarDia(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  if (ano === undefined || mes === undefined || dia === undefined) return iso;
  return `${dia}/${mes}`;
}

export function formatarData(iso: string): string {
  return `${formatarDia(iso)}/${iso.slice(0, 4)}`;
}

export function diasEntreDatas(inicio: string, fim: string): number {
  const diaInicial = criarDiaDaFazenda(inicio);
  const diaFinal = criarDiaDaFazenda(fim);
  if (!diaInicial.ok || !diaFinal.ok) return 1;
  return Math.max(1, contarDiasEntre(diaInicial.valor, diaFinal.valor));
}

export function mesCurto(iso: string): string {
  const mes = Number(iso.slice(5, 7));
  return MESES_CURTOS[mes - 1] ?? '';
}

export function rotuloDoMes(iso: string): string {
  const [ano, mes] = iso.slice(0, 7).split('-');
  if (ano === undefined || mes === undefined) return iso;
  return `${MESES_CURTOS[Number(mes) - 1] ?? mes}/${ano}`;
}

export type LinhaDoEventoDaPagina = {
  readonly id: string;
  readonly tipo: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly situacao: string;
  readonly payload: unknown;
  readonly corrige_evento_id: string | null;
  readonly anula_evento_id: string | null;
};

export const COLUNAS_DO_EVENTO =
  'id, tipo, dia_fato, registrado_em, autor_id, situacao, payload, corrige_evento_id, anula_evento_id';

export function linhasDoLote<T extends { readonly payload: unknown }>(
  eventos: ReadonlyArray<T>,
  loteId: string,
  campo: string,
): ReadonlyArray<T> {
  return eventos.filter((evento) => lerRegistro(evento.payload)?.[campo] === loteId);
}

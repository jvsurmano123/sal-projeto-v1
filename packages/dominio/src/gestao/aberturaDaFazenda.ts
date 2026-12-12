import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { exigirPapel, type RecusaDoComando } from './registro.ts';

const QUEM_ABRE_A_FAZENDA = ['consultor_responsavel'] as const;

export const ITENS_DO_MINIMO_PARA_ABRIR_FAZENDA = ['retiro', 'pasto', 'lote', 'lote_sem_cabecas', 'dono'] as const;

export type ItemDoMinimoParaAbrirFazenda = (typeof ITENS_DO_MINIMO_PARA_ABRIR_FAZENDA)[number];

export type AberturaDaFazendaGravada = { readonly abertaEm: string; readonly abertaPor: string };

export type ResumoParaAbrirFazenda = {
  readonly fazendaId: string;
  readonly abertura: AberturaDaFazendaGravada | null;
  readonly retiros: number;
  readonly pastos: number;
  readonly lotes: number;
  readonly lotesIncompletos: number;
  readonly donoConvidado: boolean;
};

export type RecusaDaAberturaDaFazenda =
  | RecusaDoComando
  | {
      readonly codigo: 'minimo_para_abrir_incompleto';
      readonly campo: ItemDoMinimoParaAbrirFazenda;
      readonly faltando: ReadonlyArray<ItemDoMinimoParaAbrirFazenda>;
    };

export type DecisaoDaAberturaDaFazenda =
  { readonly tipo: 'abrir' } | { readonly tipo: 'ja_aberta'; readonly abertura: AberturaDaFazendaGravada };

export function faltasParaAbrirFazenda(
  resumo: Omit<ResumoParaAbrirFazenda, 'fazendaId' | 'abertura'>,
): ReadonlyArray<ItemDoMinimoParaAbrirFazenda> {
  const falta: Readonly<Record<ItemDoMinimoParaAbrirFazenda, boolean>> = {
    retiro: resumo.retiros === 0,
    pasto: resumo.pastos === 0,
    lote: resumo.lotes === 0,
    lote_sem_cabecas: resumo.lotesIncompletos > 0,
    dono: !resumo.donoConvidado,
  };
  return ITENS_DO_MINIMO_PARA_ABRIR_FAZENDA.filter((item) => falta[item]);
}

export function recusaDoMinimoParaAbrirFazenda(
  faltando: ReadonlyArray<ItemDoMinimoParaAbrirFazenda>,
): RecusaDaAberturaDaFazenda | null {
  const [primeiro] = faltando;
  return primeiro === undefined ? null : { codigo: 'minimo_para_abrir_incompleto', campo: primeiro, faltando };
}

export function decidirAberturaDaFazenda(
  resumo: ResumoParaAbrirFazenda,
  autor: UsuarioParaAutorizar,
): Resultado<DecisaoDaAberturaDaFazenda, RecusaDaAberturaDaFazenda> {
  const permitido = exigirPapel(autor, resumo.fazendaId, QUEM_ABRE_A_FAZENDA);
  if (!permitido.ok) return permitido;
  if (resumo.abertura !== null) return sucesso({ tipo: 'ja_aberta', abertura: resumo.abertura });
  const recusa = recusaDoMinimoParaAbrirFazenda(faltasParaAbrirFazenda(resumo));
  return recusa === null ? sucesso({ tipo: 'abrir' }) : falha(recusa);
}

import type { CampoNoAparelho } from '@central/aplicacao';
import { rotaDoCampo, type ParadaDaRota, type SituacaoNaFila } from '@central/dominio';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { guardadasNoCocho, somarSacos, type DistribuicaoGuardada } from './distribuicaoGuardada.ts';

export type ItemDaRota = {
  readonly parada: ParadaDaRota;
  readonly situacao: SituacaoNaFila | null;
  readonly foraDosNumeros: boolean;
};
export type SituacaoDoItem = {
  readonly parada: { readonly lancamentoId: string | null };
  readonly situacao: SituacaoNaFila | null;
};

export type RotaDoRetiro =
  | { readonly tipo: 'sem_retiro_no_perfil' }
  | { readonly tipo: 'escolher_retiro' }
  | {
      readonly tipo: 'pronta';
      readonly retiroId: string;
      readonly retiroNome: string;
      readonly dia: string;
      readonly itens: ReadonlyArray<ItemDaRota>;
    };

export function foiLancada({ parada }: SituacaoDoItem): boolean {
  return parada.lancamentoId !== null;
}

export function deuProblema({ situacao }: SituacaoDoItem): boolean {
  return situacao === 'recusado' || situacao === 'rejeitado';
}

export function estaNoAparelho({ situacao }: SituacaoDoItem): boolean {
  return situacao === 'aguardando_envio';
}

type FatoDoDia = { readonly id: string; readonly tipo: string; readonly diaFato: string; readonly situacao: string };
type FatoComPayload = FatoDoDia & { readonly payload: Readonly<Record<string, unknown>> };

type ItemRefletido = Omit<ItemDaRota, 'foraDosNumeros'>;

function itemRefletido({ foto, fila }: CampoNoAparelho, parada: ParadaDaRota, dia: string): ItemRefletido {
  const naFila = fila.find(({ lancamento }) => lancamento.id === parada.lancamentoId);
  if (parada.lancamentoId !== null) return { parada, situacao: naFila?.situacao ?? null };
  const fatos: ReadonlyArray<FatoComPayload> = [
    ...fila.map((item) => ({ ...item.lancamento, ...item })),
    ...foto.eventos,
  ];
  const falha = fatos.find(
    ({ tipo, diaFato, payload, situacao }) =>
      tipo === 'distribuicao' &&
      diaFato === dia &&
      payload['cochoId'] === parada.cocho.id &&
      payload['loteId'] === parada.lote.id &&
      (situacao === 'recusado' || situacao === 'rejeitado'),
  );
  if (falha === undefined) return { parada, situacao: null };
  const sacos = falha.payload['sacos'];
  const lancada = { ...parada, lancamentoId: falha.id, sacosLancados: typeof sacos === 'number' ? sacos : null };
  return { parada: lancada, situacao: falha.situacao === 'recusado' ? 'recusado' : 'rejeitado' };
}

function comoGuardada(parada: ParadaDaRota, guardadas: ReadonlyArray<DistribuicaoGuardada>): ItemDaRota | null {
  const ultima = guardadas.at(-1);
  if (ultima === undefined) return null;
  const lancada = { ...parada, lancamentoId: ultima.id, sacosLancados: somarSacos(guardadas) };
  return { parada: lancada, situacao: 'aguardando_envio', foraDosNumeros: true };
}

function itemDaParada(campo: CampoNoAparelho, parada: ParadaDaRota, dia: string): ItemDaRota {
  const doCocho = guardadasNoCocho(campo, parada.cocho.id, dia);
  const doLote = doCocho.filter(({ loteId }) => loteId === parada.lote.id);
  const guardada = comoGuardada(parada, doLote);
  if (guardada !== null) return guardada;
  const refletido = { ...itemRefletido(campo, parada, dia), foraDosNumeros: false };
  return foiLancada(refletido) ? refletido : (comoGuardada(parada, doCocho) ?? refletido);
}

export function useRotaDoRetiro(): RotaDoRetiro {
  const { retiros, retiroId, campo, diaDoLancamento } = useFazendaNoCampo();
  if (retiros.length === 0) return { tipo: 'sem_retiro_no_perfil' };
  if (retiroId === null) return { tipo: 'escolher_retiro' };
  const itens = rotaDoCampo(campo.foto, retiroId, diaDoLancamento).map((parada) =>
    itemDaParada(campo, parada, diaDoLancamento),
  );
  const retiroNome = campo.foto.retiros.find(({ id }) => id === retiroId)?.nome ?? 'Retiro';
  return { tipo: 'pronta', retiroId, retiroNome, dia: diaDoLancamento, itens };
}

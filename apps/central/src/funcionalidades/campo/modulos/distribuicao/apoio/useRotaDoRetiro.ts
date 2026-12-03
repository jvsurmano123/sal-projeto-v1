import { rotaDoCampo, type ParadaDaRota, type SituacaoNaFila } from '@central/dominio';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export type ItemDaRota = { readonly parada: ParadaDaRota; readonly situacao: SituacaoNaFila | null };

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

export function foiLancada({ parada }: ItemDaRota): boolean {
  return parada.lancamentoId !== null;
}

export function deuProblema({ situacao }: ItemDaRota): boolean {
  return situacao === 'recusado' || situacao === 'rejeitado';
}

export function estaNoAparelho({ situacao }: ItemDaRota): boolean {
  return situacao === 'aguardando_envio';
}

export function useRotaDoRetiro(): RotaDoRetiro {
  const { retiros, retiroId, campo, diaDoLancamento } = useFazendaNoCampo();
  if (retiros.length === 0) return { tipo: 'sem_retiro_no_perfil' };
  if (retiroId === null) return { tipo: 'escolher_retiro' };
  const itens = rotaDoCampo(campo.foto, retiroId, diaDoLancamento).map((parada) => ({
    parada,
    situacao: campo.fila.find(({ lancamento }) => lancamento.id === parada.lancamentoId)?.situacao ?? null,
  }));
  const retiroNome = campo.foto.retiros.find(({ id }) => id === retiroId)?.nome ?? 'Retiro';
  return { tipo: 'pronta', retiroId, retiroNome, dia: diaDoLancamento, itens };
}

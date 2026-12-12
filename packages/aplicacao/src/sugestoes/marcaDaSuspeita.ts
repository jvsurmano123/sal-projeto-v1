import {
  VEZES_ACIMA_DA_MEDIANA_DO_COCHO,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type SuspeitaDaDistribuicao,
} from '@central/dominio';
import type { MarcaDeSuspeita } from './portas.ts';

function numero(valor: number): string {
  return String(valor).replace('.', ',');
}

function diaCurto(dia: string): string {
  const [, mes, diaDoMes] = dia.split('-');
  return `${diaDoMes ?? ''}/${mes ?? ''}`;
}

export function marcaDaSuspeita(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  suspeita: SuspeitaDaDistribuicao,
): MarcaDeSuspeita | null {
  if (lancamento.tipo !== 'distribuicao') return null;
  const cochoId = lancamento.payload.cochoId;
  const cocho = pacote.cochos.find(({ id }) => id === cochoId)?.nome ?? 'Cocho';
  const destaque = `${numero(suspeita.sacos)} sacos`;
  const foraDaFaixa = suspeita.regra === 'fora_da_faixa';
  return {
    fazendaId: lancamento.fazendaId,
    eventoId: lancamento.id,
    regra: suspeita.regra,
    titulo: `${foraDaFaixa ? 'Fora da faixa' : 'Salto no histórico'} · ${cocho} · ${diaCurto(lancamento.diaFato)}`,
    descricao: foraDaFaixa
      ? `${destaque} para uma instrução de ${numero(suspeita.referencia)} sacos (o limite é ${numero(suspeita.limite)}).`
      : `${destaque}, mais de ${String(VEZES_ACIMA_DA_MEDIANA_DO_COCHO)} vezes a mediana de ${numero(suspeita.referencia)} sacos das últimas distribuições deste cocho.`,
    destaque,
    sugestao: 'Conferir os sacos com quem lançou',
  };
}

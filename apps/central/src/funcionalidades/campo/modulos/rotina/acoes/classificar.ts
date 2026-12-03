import type { AcaoDoCampo } from '@central/dominio';

export type Urgencia = 'atrasada' | 'vence_em_3_dias' | 'aberta';

const DIAS_DE_AVISO = 3;
const MS_POR_DIA = 86_400_000;

export function somarDias(dia: string, dias: number): string {
  return new Date(new Date(`${dia}T12:00:00Z`).getTime() + dias * MS_POR_DIA)
    .toISOString()
    .slice(0, 'AAAA-MM-DD'.length);
}

export function urgenciaDaAcao(acao: AcaoDoCampo, hoje: string): Urgencia {
  if (acao.prazo < hoje) return 'atrasada';
  return acao.prazo <= somarDias(hoje, DIAS_DE_AVISO) ? 'vence_em_3_dias' : 'aberta';
}

export function prazoCurto(dia: string): string {
  const [, mes = '', data = ''] = dia.split('-');
  return `${data}/${mes}`;
}

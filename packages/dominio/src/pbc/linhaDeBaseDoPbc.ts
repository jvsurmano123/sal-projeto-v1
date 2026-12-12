export const MESES_DA_LINHA_DE_BASE_DO_PBC = 3;

export type PeriodoDaLinhaDeBaseDoPbc =
  | { readonly situacao: 'sem_implantacao' }
  | { readonly situacao: 'em_formacao'; readonly inicio: string; readonly fim: string }
  | { readonly situacao: 'fechada'; readonly inicio: string; readonly fim: string };

const DIA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function partesDoDia(diaIso: string): { readonly ano: number; readonly mes: number; readonly dia: number } | null {
  const partes = DIA_ISO.exec(diaIso);
  if (partes === null) return null;
  const [, ano, mes, dia] = partes;
  return { ano: Number(ano), mes: Number(mes), dia: Number(dia) };
}

function paraIso(data: Date): string {
  return data.toISOString().split('T')[0] ?? '';
}

function fimDaLinhaDeBase(inicio: { readonly ano: number; readonly mes: number; readonly dia: number }): string {
  const ultimoDiaDoMes = new Date(Date.UTC(inicio.ano, inicio.mes - 1 + MESES_DA_LINHA_DE_BASE_DO_PBC + 1, 0));
  const dia = Math.min(inicio.dia, ultimoDiaDoMes.getUTCDate());
  const seguinte = new Date(Date.UTC(inicio.ano, inicio.mes - 1 + MESES_DA_LINHA_DE_BASE_DO_PBC, dia));
  seguinte.setUTCDate(seguinte.getUTCDate() - 1);
  return paraIso(seguinte);
}

export function periodoDaLinhaDeBaseDoPbc(entrada: {
  readonly implantadaEm: string | null;
  readonly hoje: string;
}): PeriodoDaLinhaDeBaseDoPbc {
  if (entrada.implantadaEm === null) return { situacao: 'sem_implantacao' };
  const inicio = partesDoDia(entrada.implantadaEm);
  if (inicio === null) return { situacao: 'sem_implantacao' };
  const fim = fimDaLinhaDeBase(inicio);
  return entrada.hoje > fim
    ? { situacao: 'fechada', inicio: entrada.implantadaEm, fim }
    : { situacao: 'em_formacao', inicio: entrada.implantadaEm, fim };
}

import { FUSO_UTC, paraDiaDaFazenda, paraInstante, type DiaDaFazenda } from '../../compartilhado/datas.ts';
import { formatarDiaBrasileiro } from '../datas.ts';
import type { AlertaEsperado, EntregasParaAlerta, PrazosDasEntregas } from '../tipos.ts';

const MESES_OLHADOS_PARA_TRAS = 3;
const MES_DE_JANEIRO = 0;
const DIGITOS_DO_MES = 2;
const DIGITOS_DO_ANO = 4;
const PREFIXO_DA_ORIGEM_DO_PERIODO = '00000000-0000-4000-8000-';
const DIGITOS_DO_FIM_DA_ORIGEM = 12;

const NOMES_DOS_MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

type Mes = { readonly ano: number; readonly indice: number };

function diaEmUtc(ano: number, indiceDoMes: number, dia: number): DiaDaFazenda {
  return paraDiaDaFazenda(paraInstante(Date.UTC(ano, indiceDoMes, dia)), FUSO_UTC);
}

function partes(dia: DiaDaFazenda): Mes & { readonly dia: number } {
  const [ano, mes, numero] = dia.split('-').map(Number);
  return { ano: ano ?? 0, indice: (mes ?? 1) - 1, dia: numero ?? 1 };
}

function somarDias(dia: DiaDaFazenda, dias: number): DiaDaFazenda {
  const { ano, indice, dia: numero } = partes(dia);
  return diaEmUtc(ano, indice, numero + dias);
}

function mesAnterior({ ano, indice }: Mes, quantos: number): Mes {
  const total = ano * NOMES_DOS_MESES.length + indice - quantos;
  return { ano: Math.floor(total / NOMES_DOS_MESES.length), indice: total % NOMES_DOS_MESES.length };
}

function chaveDoMes({ ano, indice }: Mes): string {
  return `${String(ano)}-${String(indice + 1).padStart(DIGITOS_DO_MES, '0')}`;
}

function nomeDoMes({ ano, indice }: Mes): string {
  return `${NOMES_DOS_MESES[indice] ?? ''} de ${String(ano)}`;
}

function relatoriosAtrasados(
  entregas: EntregasParaAlerta,
  prazos: PrazosDasEntregas,
  hoje: DiaDaFazenda,
): ReadonlyArray<AlertaEsperado> {
  return entregas.visitasConcluidas
    .filter((visita) => !visita.relatorioEntregue)
    .map((visita) => ({ visita, vence: somarDias(visita.dia, prazos.relatorioDias) }))
    .filter(({ vence }) => hoje > vence)
    .map(({ visita, vence }) => ({
      tipo: 'relatorio_atrasado' as const,
      origemId: visita.visitaId,
      gravidade: 'atencao' as const,
      titulo: 'Relatório da visita atrasado',
      detalhe: `Visita concluída em ${formatarDiaBrasileiro(visita.dia)}; o relatório vencia em ${formatarDiaBrasileiro(vence)}, ${String(prazos.relatorioDias)} dias depois da visita`,
    }));
}

function mesesSemFechamento({
  entregas,
  prazos,
  hoje,
  inicio,
}: {
  readonly entregas: EntregasParaAlerta;
  readonly prazos: PrazosDasEntregas;
  readonly hoje: DiaDaFazenda;
  readonly inicio: DiaDaFazenda;
}): ReadonlyArray<Mes> {
  const atual = partes(hoje);
  const primeiro = partes(inicio);
  const fechados = new Set(entregas.mesesFechados);
  return Array.from({ length: MESES_OLHADOS_PARA_TRAS }, (_, indice) =>
    mesAnterior(atual, MESES_OLHADOS_PARA_TRAS - indice),
  )
    .filter((mes) => chaveDoMes(mes) >= chaveDoMes(primeiro))
    .filter((mes) => hoje > diaEmUtc(mes.ano, mes.indice + 1, prazos.fechamentoDia))
    .filter((mes) => !fechados.has(chaveDoMes(mes)));
}

function origemDoPeriodo(ano: number, mes: number): string {
  const periodo = `${String(ano).padStart(DIGITOS_DO_ANO, '0')}${String(mes).padStart(DIGITOS_DO_MES, '0')}`;
  return `${PREFIXO_DA_ORIGEM_DO_PERIODO}${periodo.padEnd(DIGITOS_DO_FIM_DA_ORIGEM, '0')}`;
}

function fechamentoAtrasado(
  entregas: EntregasParaAlerta,
  prazos: PrazosDasEntregas,
  hoje: DiaDaFazenda,
): ReadonlyArray<AlertaEsperado> {
  const inicio = entregas.inicioDoContrato;
  if (inicio === null) return [];
  return mesesSemFechamento({ entregas, prazos, hoje, inicio }).map((mes) => ({
    tipo: 'fechamento_atrasado' as const,
    origemId: origemDoPeriodo(mes.ano, mes.indice + 1),
    gravidade: 'atencao' as const,
    titulo: `Fechamento de ${nomeDoMes(mes)} atrasado`,
    detalhe: `O fechamento de ${nomeDoMes(mes)} vencia no dia ${String(prazos.fechamentoDia)} do mês seguinte e ainda não foi publicado`,
  }));
}

function panAtrasado(
  entregas: EntregasParaAlerta,
  prazos: PrazosDasEntregas,
  hoje: DiaDaFazenda,
): ReadonlyArray<AlertaEsperado> {
  const inicio = entregas.inicioDoContrato;
  if (inicio === null) return [];
  const { ano } = partes(hoje);
  const vence = diaEmUtc(ano, MES_DE_JANEIRO, prazos.panDia);
  if (inicio > vence || hoje <= vence || entregas.anosComPanEntregue.includes(ano)) return [];
  return [
    {
      tipo: 'pan_atrasado',
      origemId: origemDoPeriodo(ano, 0),
      gravidade: 'atencao',
      titulo: `PAN ${String(ano)} atrasado`,
      detalhe: `O PAN de ${String(ano)} vencia em ${formatarDiaBrasileiro(vence)} e ainda não foi entregue`,
    },
  ];
}

export function entregasAtrasadas({
  entregas,
  hoje,
}: {
  readonly entregas: EntregasParaAlerta | null | undefined;
  readonly hoje: DiaDaFazenda;
}): ReadonlyArray<AlertaEsperado> {
  if (entregas === null || entregas === undefined || entregas.prazos === null) return [];
  const { prazos } = entregas;
  return [
    ...relatoriosAtrasados(entregas, prazos, hoje),
    ...fechamentoAtrasado(entregas, prazos, hoje),
    ...panAtrasado(entregas, prazos, hoje),
  ];
}

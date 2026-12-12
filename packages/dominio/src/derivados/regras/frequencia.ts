import { contarDiasEntre, type DiaDaFazenda } from '../../compartilhado/datas.ts';
import { diasEntreVisitas } from '../../gestao/frequencia.ts';
import { formatarDiaBrasileiro } from '../datas.ts';
import type { AlertaEsperado, ContratoParaAlerta, RotinaParaAlerta } from '../tipos.ts';

function referencia(contrato: ContratoParaAlerta, ultimaVisita: DiaDaFazenda | null): DiaDaFazenda {
  return ultimaVisita !== null && ultimaVisita > contrato.inicio ? ultimaVisita : contrato.inicio;
}

function textoDaReferencia(contrato: ContratoParaAlerta, ultimaVisita: DiaDaFazenda | null): string {
  return ultimaVisita !== null && ultimaVisita > contrato.inicio
    ? `Última visita concluída em ${formatarDiaBrasileiro(ultimaVisita)}`
    : `Nenhuma visita concluída desde o início do contrato, em ${formatarDiaBrasileiro(contrato.inicio)}`;
}

export function visitaForaDaFrequencia({
  rotina,
  hoje,
}: {
  readonly rotina: RotinaParaAlerta | null;
  readonly hoje: DiaDaFazenda;
}): ReadonlyArray<AlertaEsperado> {
  if (rotina === null) return [];
  const { contrato, ultimaVisitaConcluida } = rotina;
  const limite = rotina.limites.frequencia;
  if (limite === null || contrato === null) return [];
  const { frequencia } = contrato;
  if (frequencia === null || contrato.inicio > hoje) return [];
  const intervalo = diasEntreVisitas(frequencia);
  const desde = referencia(contrato, ultimaVisitaConcluida);
  if (contarDiasEntre(desde, hoje) <= intervalo + limite.toleranciaDias) return [];
  return [
    {
      tipo: 'visita_fora_da_frequencia',
      origemId: contrato.contratoId,
      gravidade: 'atencao',
      titulo: 'Visita fora da frequência contratada',
      detalhe: `${textoDaReferencia(contrato, ultimaVisitaConcluida)}; a frequência ${frequencia} pede uma visita a cada ${String(intervalo)} dias, com tolerância de ${String(limite.toleranciaDias)} dias`,
    },
  ];
}

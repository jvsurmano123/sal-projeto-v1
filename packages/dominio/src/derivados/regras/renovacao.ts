import { contarDiasEntre, type DiaDaFazenda } from '../../compartilhado/datas.ts';
import { formatarDiaBrasileiro } from '../datas.ts';
import type { AlertaEsperado, RotinaParaAlerta } from '../tipos.ts';

export function renovacaoProxima({
  rotina,
  hoje,
}: {
  readonly rotina: RotinaParaAlerta | null;
  readonly hoje: DiaDaFazenda;
}): ReadonlyArray<AlertaEsperado> {
  if (rotina === null) return [];
  const { contrato } = rotina;
  const limite = rotina.limites.renovacao;
  if (limite === null || contrato === null) return [];
  if (contarDiasEntre(hoje, contrato.fim) > limite.dias) return [];
  return [
    {
      tipo: 'renovacao_proxima',
      origemId: contrato.contratoId,
      gravidade: 'atencao',
      titulo: 'Renovação de contrato próxima',
      detalhe: `Fim do contrato em ${formatarDiaBrasileiro(contrato.fim)}; o aviso começa ${String(limite.dias)} dias antes do fim`,
    },
  ];
}

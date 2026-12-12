import type { ContratoLido } from '@central/aplicacao';
import { diasAteRenovar, estaPertoDeRenovar } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';

export function SeloDaRenovacao({
  contrato,
  hoje,
  diasDoAviso,
}: {
  readonly contrato: ContratoLido;
  readonly hoje: string;
  readonly diasDoAviso: number | null;
}) {
  if (contrato.situacao === 'encerrado') return <SeloDeStatus estado="offline" palavra="Encerrado" />;
  const dias = diasAteRenovar(contrato.fim, hoje);
  if (dias < 0) return <SeloDeStatus estado="danger" palavra={`Venceu há ${String(-dias)} dias`} />;
  const estado = estaPertoDeRenovar(contrato.fim, hoje, diasDoAviso) ? 'warning' : 'ok';
  return <SeloDeStatus estado={estado} palavra={`Vence em ${String(dias)} dias`} />;
}

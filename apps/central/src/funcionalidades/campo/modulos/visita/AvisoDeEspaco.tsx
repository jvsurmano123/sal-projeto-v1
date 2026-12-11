import { FOTOS_PARA_AVISAR_DE_ESPACO, fotosQueCabem } from '@central/dominio';
import { TriangleAlert } from 'lucide-react';
import { useAparelhoDoCampo } from '../../dados/useAparelhoDoCampo.ts';
import { useFotosPendentes } from '../../dados/useFotosPendentes.ts';

export function AvisoDeEspaco() {
  const { aparelho } = useAparelhoDoCampo();
  const fotosNaFila = useFotosPendentes().length;
  if (aparelho.cotaEmBytes === null || aparelho.usoEmBytes === null) return null;
  const cabem = fotosQueCabem(aparelho.cotaEmBytes - aparelho.usoEmBytes);
  if (cabem >= FOTOS_PARA_AVISAR_DE_ESPACO) return null;
  return (
    <p
      role="status"
      className="flex items-start gap-2 border-l-3 border-status-warning bg-status-warning-soft p-3 text-base leading-6 text-foreground"
    >
      <TriangleAlert aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-status-warning" />
      <span>
        <strong className="font-semibold">{`Pouco espaço: cabem mais ${String(cabem)} foto${cabem === 1 ? '' : 's'}.`}</strong>
        {fotosNaFila === 0
          ? ' Libere espaço no celular antes de tirar mais fotos.'
          : ` As ${String(fotosNaFila)} já tiradas sobem primeiro quando tiver sinal e liberam espaço.`}
      </span>
    </p>
  );
}

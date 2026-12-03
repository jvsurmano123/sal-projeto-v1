import type { PacoteDoCampo } from '@central/dominio';
import { Info } from 'lucide-react';

function formatarDia(dia: string): string {
  const [ano = '', mes = '', data = ''] = dia.split('-');
  return `${data}/${mes}/${ano}`;
}

type Props = { readonly podeRegistrar: boolean; readonly jaMarcadas: PacoteDoCampo['vedacoes'] };

export function AvisosDaVedacao({ podeRegistrar, jaMarcadas }: Props) {
  return (
    <>
      {podeRegistrar ? null : (
        <p role="status" className="border-l-3 border-status-warning bg-status-warning-soft p-3 text-base leading-6">
          O seu perfil não registra vedação. Peça ao consultor responsável.
        </p>
      )}
      <p className="flex items-start gap-2 bg-secondary p-3 text-base leading-5 text-foreground">
        <Info aria-hidden="true" size={20} className="shrink-0" />
        Enquanto vedado, o pasto sai das contas de oferta e lotação. Transferir para ele continua possível, com aviso.
      </p>
      {jaMarcadas.length === 0 ? null : (
        <section aria-label="Vedações do pasto" className="flex flex-col gap-1">
          <h2 className="font-body text-base font-semibold">Já marcadas neste pasto</h2>
          {jaMarcadas.map(({ inicio, fim, motivo }) => (
            <p key={`${inicio}-${fim}`} className="border-2 border-border bg-card p-3 text-base tabular-nums">
              {`${formatarDia(inicio)} a ${formatarDia(fim)} · ${motivo === 'reforma' ? 'reforma' : 'vedação'}`}
            </p>
          ))}
        </section>
      )}
    </>
  );
}

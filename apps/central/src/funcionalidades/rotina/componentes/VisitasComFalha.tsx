import type { VisitaIlegivel } from '@central/aplicacao';
import { nomeDoDia, textoDoDia } from '../../comum';

type Props = {
  readonly visitas: ReadonlyArray<VisitaIlegivel>;
  readonly nomeDaFazenda: (id: string) => string;
};

export function VisitasComFalha({ visitas, nomeDaFazenda }: Props) {
  return visitas.map((visita, posicao) => (
    <div
      key={`${visita.id}-${String(posicao)}`}
      role="alert"
      className="flex flex-col gap-0.5 border-l-3 border-destructive bg-status-danger-soft p-3"
    >
      <p className="text-sm font-semibold text-foreground">Esta visita não abriu</p>
      <p className="text-[13px] leading-[18px] text-foreground">
        {`${nomeDaFazenda(visita.fazendaId)} · ${nomeDoDia(visita.dia)} ${textoDoDia(visita.dia).slice(0, 5)} · ${visita.hora.slice(0, 5)}`}
      </p>
      <p className="text-[13px] leading-[18px] text-foreground">
        Nada foi perdido e as outras visitas continuam aqui. Avise o suporte.
      </p>
    </div>
  ));
}

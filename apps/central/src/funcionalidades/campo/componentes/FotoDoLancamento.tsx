import { ROTULO_DE_CAMPO } from '../modulos/rotina/compartilhado/classes.ts';
import { CapturaDeFoto } from './CapturaDeFoto.tsx';
import { FilaDeFotos } from './FilaDeFotos.tsx';

type Props = {
  readonly rotulo: string;
  readonly foto: string | null;
  readonly aoTrocar: (foto: string | null) => void;
};

export function FotoDoLancamento({ rotulo, foto, aoTrocar }: Props) {
  return (
    <section aria-label={rotulo} className="flex flex-col gap-2">
      <h2 className={`font-body ${ROTULO_DE_CAMPO}`}>{rotulo}</h2>
      <CapturaDeFoto foto={foto} aoTrocar={aoTrocar} />
      <FilaDeFotos />
    </section>
  );
}

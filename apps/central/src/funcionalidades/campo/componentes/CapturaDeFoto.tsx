import { Camera } from 'lucide-react';
import { useCapturaDeFoto } from './useCapturaDeFoto.tsx';

type Props = {
  readonly foto: string | null;
  readonly aoTrocar: (foto: string | null) => void;
};

const AREA_DA_FOTO =
  'flex min-h-[104px] w-full max-w-[180px] flex-col items-center justify-center gap-1 border-2 border-dashed border-foreground bg-card text-base leading-5 font-semibold text-foreground active:bg-secondary';
const BOTAO_SECUNDARIO =
  'min-h-12 border-2 border-input bg-card px-3 text-base font-semibold text-foreground active:bg-secondary';

function BotaoDeTirarFoto({ aoClicar }: { readonly aoClicar: () => void }) {
  return (
    <button type="button" onClick={aoClicar} className={AREA_DA_FOTO}>
      <Camera aria-hidden="true" size={26} />
      Tirar foto
    </button>
  );
}

function FotoPronta({
  foto,
  aoClicar,
  aoRemover,
}: {
  readonly foto: string;
  readonly aoClicar: () => void;
  readonly aoRemover: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <img
        alt="Foto do lançamento"
        src={`data:image/jpeg;base64,${foto}`}
        className="size-24 border border-border object-cover"
      />
      <div className="flex flex-col gap-2">
        <span className="text-base leading-5 font-semibold text-foreground">Foto pronta</span>
        <button type="button" onClick={aoClicar} className={BOTAO_SECUNDARIO}>
          Trocar foto
        </button>
        <button type="button" onClick={aoRemover} className="min-h-12 px-3 text-base font-semibold text-primary">
          Remover
        </button>
      </div>
    </div>
  );
}

export function CapturaDeFoto({ foto, aoTrocar }: Props) {
  const { abrirCamera, entrada, erro } = useCapturaDeFoto(aoTrocar);
  return (
    <div className="flex flex-col gap-2">
      {foto === null ? (
        <BotaoDeTirarFoto aoClicar={abrirCamera} />
      ) : (
        <FotoPronta
          foto={foto}
          aoClicar={abrirCamera}
          aoRemover={() => {
            aoTrocar(null);
          }}
        />
      )}
      {entrada}
      {erro === null ? null : (
        <p role="alert" className="text-base leading-5 text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}

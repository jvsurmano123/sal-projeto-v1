import { cn } from '@central/ui';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

const CONTORNO = cn(
  'flex min-h-14 w-full items-center justify-center gap-2.5 border-2 border-foreground bg-card px-3 text-[17px] leading-5.5 font-semibold text-foreground active:bg-secondary',
  FOCO,
);

export function AcaoDoCampo({ rotulo, aoClicar }: { readonly rotulo: string; readonly aoClicar: () => void }) {
  return (
    <button type="button" onClick={aoClicar} className={CONTORNO}>
      {rotulo}
    </button>
  );
}

export function AbrirDeNovo() {
  return (
    <AcaoDoCampo
      rotulo="Abrir de novo"
      aoClicar={() => {
        window.location.reload();
      }}
    />
  );
}

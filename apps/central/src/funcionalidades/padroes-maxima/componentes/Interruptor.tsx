export function Interruptor(props: {
  readonly rotulo: string;
  readonly estado: 'ligado' | 'desligado';
  readonly modo: 'editavel' | 'travado';
  readonly aoMudar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.estado === 'ligado'}
      aria-label={props.rotulo}
      disabled={props.modo === 'travado'}
      onClick={props.aoMudar}
      className={`flex h-[22px] w-10 shrink-0 rounded-full p-[3px] transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-50 ${props.estado === 'ligado' ? 'justify-end bg-primary' : 'justify-start border border-input bg-secondary p-[2px]'}`}
    >
      <span
        aria-hidden="true"
        className={`size-4 rounded-full bg-card ${props.estado === 'ligado' ? '' : 'border border-input'}`}
      />
    </button>
  );
}

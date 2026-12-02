import simboloM from './logo-m.png';

export function SimboloDaMaxima() {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden bg-foreground">
      <img src={simboloM} alt="Máxima Agronegócios" className="size-[132px] max-w-none shrink-0" />
    </span>
  );
}

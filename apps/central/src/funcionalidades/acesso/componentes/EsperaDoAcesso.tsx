export function EsperaDoAcesso() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-5 md:gap-6">
      <span className="sr-only">Conferindo o seu acesso…</span>
      <div aria-hidden className="h-[38px] w-3/4 animate-pulse bg-secondary [animation-duration:1.5s]" />
      <div aria-hidden className="h-6 w-full animate-pulse bg-secondary [animation-duration:1.5s]" />
      <div aria-hidden className="h-14 w-full animate-pulse bg-secondary [animation-duration:1.5s] md:h-12" />
    </div>
  );
}

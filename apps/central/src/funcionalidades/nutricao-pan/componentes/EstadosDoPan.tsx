import { Lock } from 'lucide-react';

const BLOCO = 'animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none';

export function EsperaDoPan() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Abrindo o PAN…</span>
      <span aria-hidden="true" className={`h-12 w-full ${BLOCO}`} />
      <span aria-hidden="true" className="flex flex-col gap-2 border border-border bg-card p-5">
        {['a', 'b', 'c', 'd', 'e'].map((linha) => (
          <span key={linha} className="flex gap-2">
            <span className={`h-9 w-[170px] ${BLOCO}`} />
            <span className={`h-9 flex-1 ${BLOCO}`} />
          </span>
        ))}
      </span>
    </div>
  );
}

export function PanSemPermissao() {
  return (
    <section className="flex flex-col items-center gap-3 border border-border bg-card px-6 py-12 text-center">
      <Lock aria-hidden="true" size={32} className="text-foreground" />
      <h3 className="font-display text-titulo-2 font-semibold text-foreground">O PAN é editado pela Máxima</h3>
      <p className="max-w-[420px] font-body text-sm leading-5 text-muted-foreground">
        Seu perfil vê o PAN publicado e as entregas. Para pedir mudança, comente na entrega.
      </p>
    </section>
  );
}

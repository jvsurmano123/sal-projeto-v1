import { useState } from 'react';

export function useNadaGravado() {
  const [acao, setAcao] = useState<string | null>(null);
  return { acao, registrar: setAcao };
}

export function AvisoNadaGravado({ acao }: { readonly acao: string | null }) {
  if (acao === null) return null;
  return (
    <p
      role="status"
      className="border-l-3 border-status-info bg-status-info-soft p-3 text-[13px] leading-[18px] text-foreground"
    >
      <span className="font-semibold">{acao}.</span> Exemplo: nada foi gravado.
    </p>
  );
}

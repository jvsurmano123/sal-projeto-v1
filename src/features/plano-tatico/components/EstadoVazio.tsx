import React from 'react';
import { ClipboardList } from 'lucide-react';

interface EstadoVazioProps {
  titulo: string;
  descricao: string;
  /** Ação para resolver o vazio (ex.: botão "Nova entrada"). */
  acao?: React.ReactNode;
}

export function EstadoVazio({ titulo, descricao, acao }: EstadoVazioProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 border border-border bg-card px-6 py-12 text-center">
      <ClipboardList className="size-10 text-border" strokeWidth={1.5} aria-hidden="true" />
      <h3 className="font-display text-xl font-bold text-foreground">{titulo}</h3>
      <p className="max-w-md font-body text-base text-muted-foreground">{descricao}</p>
      {acao}
    </div>
  );
}

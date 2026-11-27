import React from 'react';
import { Label } from '@/components/ui/label';

interface CampoProps {
  id: string;
  rotulo: string;
  /** Texto de ajuda abaixo do campo. */
  ajuda?: string;
  erro?: string | null;
  className?: string;
  children: React.ReactNode;
}

/** Rótulo visível + controle + mensagem de erro (associada por aria-describedby no controle). */
export function Campo({ id, rotulo, ajuda, erro, className, children }: CampoProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ''}`}>
      <Label htmlFor={id} className="font-body text-sm font-medium text-foreground">
        {rotulo}
      </Label>
      {children}
      {ajuda && !erro && <p className="text-xs text-muted-foreground">{ajuda}</p>}
      {erro && (
        <p id={`${id}-erro`} className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}

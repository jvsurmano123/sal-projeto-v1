import React from 'react';
import { Button } from '@/components/ui/button';

interface BotaoAcaoProps {
  rotulo: string;
  /** Por que está desabilitado (ex.: sem internet); ausente = habilitado. */
  motivo?: string;
  destrutiva?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

/** Botão de ícone de uma linha (com rótulo acessível e motivo quando desabilitado). */
export function BotaoAcao({ rotulo, motivo, destrutiva, onClick, children }: BotaoAcaoProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={rotulo}
      title={motivo ?? rotulo}
      disabled={!!motivo}
      onClick={onClick}
      className={destrutiva ? 'rounded-none text-destructive hover:bg-destructive/10 hover:text-destructive' : 'rounded-none'}
    >
      {children}
    </Button>
  );
}

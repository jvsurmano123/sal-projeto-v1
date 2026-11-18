import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Lançamentos (morte, transferência…) parados porque outro lançamento foi recusado
 * (ex.: lote criado offline que o servidor recusou). Não entram na contagem de animais
 * até o problema ser resolvido em Pendências (issue #36).
 */
export const AvisoLancamentosParados: React.FC<{ quantidade: number }> = ({ quantidade }) => {
  if (quantidade <= 0) return null;
  return (
    <div role="status" className="mb-4 border border-border border-l-4 border-l-destructive bg-card p-4 text-sm text-foreground">
      <strong>
        {quantidade === 1 ? '1 lançamento está parado' : `${quantidade} lançamentos estão parados`}
      </strong>{' '}
      porque outro lançamento foi recusado pelo servidor. Enquanto isso, {quantidade === 1 ? 'ele não entra' : 'eles não entram'} na
      contagem de animais dos lotes.{' '}
      <Link to="/pendencias" className="font-medium text-signal underline">
        Resolver em Pendências
      </Link>
    </div>
  );
};

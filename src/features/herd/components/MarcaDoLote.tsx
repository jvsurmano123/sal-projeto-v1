import React from 'react';
import { Badge } from '@/components/ui/badge';
import type { MarcaDoLote } from '../utils/marcasDosLotes';

/** Selo da linha do lote: lançamento aguardando envio ou com problema (ver Pendências). */
export const MarcaDoLoteBadge: React.FC<{ marca?: MarcaDoLote }> = ({ marca }) => {
  if (!marca) return null;
  return marca === 'falhou' ? (
    <Badge variant="destructive" className="ml-2" title="Há um lançamento ligado a este lote com problema. Veja em Pendências.">
      Com problema
    </Badge>
  ) : (
    <Badge variant="outline" className="ml-2" title="Há um lançamento ligado a este lote que ainda não foi enviado.">
      Não enviado
    </Badge>
  );
};

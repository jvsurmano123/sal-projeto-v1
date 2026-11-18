import React from 'react';
import { Badge } from '@/components/ui/badge';
import type { MarcaDoLote } from '../utils/marcasDosLotes';

interface Props {
  marca?: MarcaDoLote;
  /** Há uma reversão de nascimento aguardando envio neste lote (#37). */
  reversaoPendente?: boolean;
}

/**
 * Selo único da linha do lote. Prioridade: "Com problema" (lançamento recusado) >
 * "Reversão pendente" (mais específico que "Não enviado") > "Não enviado".
 */
export const MarcaDoLoteBadge: React.FC<Props> = ({ marca, reversaoPendente }) => {
  if (marca === 'falhou') {
    return (
      <Badge variant="destructive" className="ml-2" title="Há um lançamento ligado a este lote com problema. Veja em Pendências.">
        Com problema
      </Badge>
    );
  }
  if (reversaoPendente) {
    return (
      <Badge variant="outline" className="ml-2 uppercase" title="A reversão de um nascimento deste lote ainda não foi enviada.">
        Reversão pendente
      </Badge>
    );
  }
  if (marca === 'pendente') {
    return (
      <Badge variant="outline" className="ml-2" title="Há um lançamento ligado a este lote que ainda não foi enviado.">
        Não enviado
      </Badge>
    );
  }
  return null;
};

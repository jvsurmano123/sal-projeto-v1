import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { useState } from 'react';

export function useMarcacaoDePastos(visiveis: readonly PastoDaTelaDePastagem[]) {
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set());
  const todos = visiveis.every((pasto) => marcados.has(pasto.id));
  return {
    marcados,
    aoMarcar: (id: string) => {
      setMarcados((atual) => {
        const novo = new Set(atual);
        if (novo.has(id)) novo.delete(id);
        else novo.add(id);
        return novo;
      });
    },
    aoMarcarTodos: () => {
      setMarcados(todos ? new Set() : new Set(visiveis.map((pasto) => pasto.id)));
    },
    aoLimpar: () => {
      setMarcados(new Set());
    },
  };
}

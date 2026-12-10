import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-planos/telas';

export function rotasDePlanos(): RouteObject[] {
  return [
    { path: 'plano-tatico', ...telaSobDemanda(`${BASE}/TelaPlanoTatico.tsx`, 'TelaPlanoTatico') },
    {
      path: 'calendario-sanitario',
      ...telaSobDemanda(`${BASE}/TelaCalendarioSanitario.tsx`, 'TelaCalendarioSanitario'),
    },
    { path: 'metas', ...telaSobDemanda(`${BASE}/TelaMetas.tsx`, 'TelaMetas') },
  ];
}

import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-visao/telas';

export function rotasDeVisao(): RouteObject[] {
  return [
    { path: 'pbc', ...telaSobDemanda(`${BASE}/TelaPbc.tsx`, 'TelaPbc') },
    { path: 'linha-do-tempo', ...telaSobDemanda(`${BASE}/TelaLinhaDoTempo.tsx`, 'TelaLinhaDoTempo') },
  ];
}

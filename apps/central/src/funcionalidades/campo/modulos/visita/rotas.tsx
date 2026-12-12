import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/campo/modulos/visita';

export function rotasDaVisita(): RouteObject[] {
  return [
    { path: 'visita', ...telaSobDemanda(`${BASE}/TelaAbrirVisita.tsx`, 'TelaAbrirVisita') },
    { path: 'visita/nova', ...telaSobDemanda(`${BASE}/TelaChegadaDaVisita.tsx`, 'TelaChegadaDaVisita') },
    { path: 'visita/:visitaId', ...telaSobDemanda(`${BASE}/TelaRoteiroDaVisita.tsx`, 'TelaRoteiroDaVisita') },
    { path: 'visita/:visitaId/saida', ...telaSobDemanda(`${BASE}/TelaSaidaDaVisita.tsx`, 'TelaSaidaDaVisita') },
  ];
}

import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-pastagem/telas';

export function rotasDePastagem(): RouteObject[] {
  return [
    { path: 'mapa', ...telaSobDemanda(`${BASE}/TelaMapa.tsx`, 'TelaMapa') },
    { path: 'tratos', ...telaSobDemanda(`${BASE}/TelaTratos.tsx`, 'TelaTratos') },
    { path: 'areas-e-chuva', ...telaSobDemanda(`${BASE}/TelaAreasEChuva.tsx`, 'TelaAreasEChuva') },
    { path: 'analise-de-pastagens', ...telaSobDemanda(`${BASE}/TelaAnalise.tsx`, 'TelaAnalise') },
  ];
}

import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-rotina/telas';

export function rotasDeRotina(): RouteObject[] {
  return [
    { path: 'visitas', ...telaSobDemanda(`${BASE}/TelaVisitas.tsx`, 'TelaVisitas') },
    { path: 'acoes', ...telaSobDemanda(`${BASE}/TelaAcoes.tsx`, 'TelaAcoes') },
    { path: 'alertas', ...telaSobDemanda(`${BASE}/TelaAlertas.tsx`, 'TelaAlertas') },
    { path: 'revisoes', ...telaSobDemanda(`${BASE}/TelaRevisoes.tsx`, 'TelaRevisoes') },
    { path: 'sugestoes', ...telaSobDemanda(`${BASE}/TelaSugestoes.tsx`, 'TelaSugestoes') },
    { path: 'distribuicoes', ...telaSobDemanda(`${BASE}/TelaDistribuicoes.tsx`, 'TelaDistribuicoes') },
  ];
}

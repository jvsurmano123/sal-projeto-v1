import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/campo/modulos/distribuicao';

export function rotasDoDistribuicao(): RouteObject[] {
  return [
    { path: 'distribuicao', ...telaSobDemanda(`${BASE}/TelaListaDeCochos.tsx`, 'TelaListaDeCochos') },
    { path: 'distribuicao/rota', ...telaSobDemanda(`${BASE}/TelaRotaDoDia.tsx`, 'TelaRotaDoDia') },
    { path: 'distribuicao/retroativo', ...telaSobDemanda(`${BASE}/TelaRetroativo.tsx`, 'TelaRetroativo') },
    {
      path: 'distribuicao/:cochoId',
      ...telaSobDemanda(`${BASE}/TelaLancarDistribuicao.tsx`, 'TelaLancarDistribuicao'),
    },
    { path: 'batida', ...telaSobDemanda(`${BASE}/TelaBatida.tsx`, 'TelaBatida') },
  ];
}

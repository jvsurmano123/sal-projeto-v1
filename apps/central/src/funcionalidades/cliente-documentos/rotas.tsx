import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-documentos/telas';

export function rotasDeDocumentos(): RouteObject[] {
  return [
    { path: 'entregas', ...telaSobDemanda(`${BASE}/TelaEntregas.tsx`, 'TelaEntregas') },
    { path: 'cofre', ...telaSobDemanda(`${BASE}/TelaCofre.tsx`, 'TelaCofre') },
    { path: 'dossie', ...telaSobDemanda(`${BASE}/TelaDossie.tsx`, 'TelaDossie') },
    { path: 'retrospectiva', ...telaSobDemanda(`${BASE}/TelaRetrospectiva.tsx`, 'TelaRetrospectiva') },
  ];
}

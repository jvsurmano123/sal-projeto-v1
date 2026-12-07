import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/campo/modulos/estoque';

export function rotasDoEstoque(): RouteObject[] {
  return [
    { path: 'estoque', ...telaSobDemanda(`${BASE}/FormularioDeEntrada.tsx`, 'FormularioDeEntrada') },
    { path: 'estoque/baixa', ...telaSobDemanda(`${BASE}/FormularioDeBaixa.tsx`, 'FormularioDeBaixa') },
    { path: 'estoque/contagem', ...telaSobDemanda(`${BASE}/FormularioDeContagem.tsx`, 'FormularioDeContagem') },
  ];
}

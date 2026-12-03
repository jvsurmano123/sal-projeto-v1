import type { RouteObject } from 'react-router';
import { FormularioDeBaixa } from './FormularioDeBaixa.tsx';
import { FormularioDeContagem } from './FormularioDeContagem.tsx';
import { FormularioDeEntrada } from './FormularioDeEntrada.tsx';

export const rotasDoEstoque: RouteObject[] = [
  { path: 'estoque', element: <FormularioDeEntrada /> },
  { path: 'estoque/baixa', element: <FormularioDeBaixa /> },
  { path: 'estoque/contagem', element: <FormularioDeContagem /> },
];
